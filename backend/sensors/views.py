from datetime import timedelta
from pathlib import Path
import re

from django.contrib.auth.models import User
from django.conf import settings
from django.http import FileResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .email_service.mailer import (
    send_failure_alert_email,
    send_maintenance_report_email,
    send_password_reset_email,
)
from .genai.report import generate_report
from .ml.predict import predict as ml_predict
from .models import Alert, MachineRegistry, MaintenanceReport, PasswordResetToken, Prediction, SensorReading
from .pdf_report import generate_report_pdf
from .serializers import (
    AlertSerializer,
    MaintenanceReportSerializer,
    MachineRegistrySerializer,
    PredictionSerializer,
    RegisterSerializer,
    SensorReadingSerializer,
    UserSerializer,
)

ALLOWED_STATUSES = {"healthy", "warning", "critical"}


def _normalize_status(raw_status: str) -> str:
    value = str(raw_status or "").strip().lower()
    if value in ALLOWED_STATUSES:
        return value
    if value in {"high", "failure"}:
        return "critical"
    return "healthy"


def _to_float(request_data, field_name):
    try:
        return float(request_data.get(field_name))
    except (TypeError, ValueError):
        raise ValueError(f"Invalid numeric value for '{field_name}'.")


def _severity_from_probability(probability: float) -> str:
    if float(probability) > 0.8:
        return "critical"
    if float(probability) > 0.6:
        return "high"
    return "medium"


def _resolve_report_pdf_path(report: MaintenanceReport) -> Path | None:
    if not report.pdf_file_path:
        return None

    media_root = Path(getattr(settings, "MEDIA_ROOT", Path(settings.BASE_DIR) / "media"))
    absolute_pdf = (media_root / report.pdf_file_path).resolve()
    media_root_resolved = media_root.resolve()

    if not str(absolute_pdf).startswith(str(media_root_resolved)):
        return None

    if not absolute_pdf.exists() or not absolute_pdf.is_file():
        return None

    return absolute_pdf


def _ensure_report_pdf(report: MaintenanceReport) -> Path | None:
    existing = _resolve_report_pdf_path(report)
    if existing:
        return existing

    prediction = report.prediction
    reading = prediction.reading
    try:
        report.pdf_file_path = generate_report_pdf(report, prediction, reading)
        report.save(update_fields=["pdf_file_path"])
    except Exception:
        return None

    return _resolve_report_pdf_path(report)


def _build_report_download_filename(report: MaintenanceReport) -> str:
    reading = report.prediction.reading
    raw_machine = str(reading.machine_id or "machine")
    machine = re.sub(r"[^A-Za-z0-9_-]+", "-", raw_machine).strip("-") or "machine"

    timestamp = reading.timestamp
    if timestamp:
        if timezone.is_naive(timestamp):
            stamp = timestamp.strftime("%Y%m%dT%H%M%S")
        else:
            stamp = timestamp.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    else:
        stamp = timezone.now().astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")

    return f"sentineliq-report-{machine}-{stamp}.pdf"


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    ser = RegisterSerializer(data=request.data)
    if ser.is_valid():
        user = ser.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": UserSerializer(user).data,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            },
            status=status.HTTP_201_CREATED,
        )
    return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    from django.contrib.auth import authenticate

    username = request.data.get("username")
    password = request.data.get("password")
    user = authenticate(username=username, password=password)
    if user:
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": UserSerializer(user).data,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            }
        )
    return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)


@api_view(["POST"])
@permission_classes([AllowAny])
def forgot_password(request):
    email = request.data.get("email")
    if not email:
        return Response({"error": "Email is required."}, status=400)

    try:
        user = User.objects.get(email=email)
        token_obj = PasswordResetToken.objects.create(user=user)
        frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:5173")
        reset_url = f"{frontend_url}/reset-password?token={token_obj.token}"
        send_password_reset_email(email, reset_url)
        return Response({"message": "Reset email sent."})
    except User.DoesNotExist:
        return Response({"message": "Reset email sent."})


@api_view(["POST"])
@permission_classes([AllowAny])
def reset_password(request):
    token = request.data.get("token")
    new_password = request.data.get("password")

    if not token or not new_password:
        return Response({"error": "Token and password are required."}, status=400)

    try:
        token_obj = PasswordResetToken.objects.get(token=token)
        if not token_obj.is_valid():
            return Response({"error": "Token expired or already used."}, status=400)
        token_obj.user.set_password(new_password)
        token_obj.user.save()
        token_obj.used = True
        token_obj.save()
        return Response({"message": "Password reset successful."})
    except PasswordResetToken.DoesNotExist:
        return Response({"error": "Invalid token."}, status=400)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def predict_view(request):
    data = request.data
    required = ["machine_id", "temperature", "pressure", "vibration", "flow_rate", "humidity"]
    missing = [field for field in required if field not in data]
    if missing:
        return Response({"error": f"Missing field(s): {', '.join(missing)}"}, status=400)

    try:
        machine_id = str(data["machine_id"]).strip()
        temperature = _to_float(data, "temperature")
        pressure = _to_float(data, "pressure")
        vibration = _to_float(data, "vibration")
        flow_rate = _to_float(data, "flow_rate")
        humidity = _to_float(data, "humidity")
    except ValueError as exc:
        return Response({"error": str(exc)}, status=400)

    # Keep user machine catalog in sync.
    MachineRegistry.objects.get_or_create(user=request.user, machine_id=machine_id)

    reading = SensorReading.objects.create(
        user=request.user,
        machine_id=machine_id,
        temperature=temperature,
        pressure=pressure,
        vibration=vibration,
        flow_rate=flow_rate,
        humidity=humidity,
    )

    result = ml_predict(
        machine_id=machine_id,
        temperature=temperature,
        pressure=pressure,
        vibration=vibration,
        flow_rate=flow_rate,
        humidity=humidity,
    )

    if result.get("error"):
        return Response(
            {
                "reading_id": str(reading.id),
                "error": f"Prediction failed: {result['error']}",
            },
            status=500,
        )

    prediction = Prediction.objects.create(
        reading=reading,
        rf_probability=float(result["rf_probability"]),
        xgb_probability=float(result["xgb_probability"]),
        ensemble_probability=float(result["ensemble_probability"]),
        predicted_failure=bool(result["predicted_failure"]),
        status=_normalize_status(result["status"]),
        feature_importance=result.get("feature_importance", {}),
    )

    report_data = None
    alert_data = None

    if prediction.predicted_failure:
        sensor_data = {
            "temperature": temperature,
            "pressure": pressure,
            "vibration": vibration,
            "flow_rate": flow_rate,
            "humidity": humidity,
        }
        report_result = generate_report(machine_id, sensor_data, result)

        severity = _severity_from_probability(prediction.ensemble_probability)
        scheduled_dt = timezone.now() + timedelta(hours=2 if severity == "critical" else 8)

        report_obj = MaintenanceReport.objects.create(
            prediction=prediction,
            root_cause=report_result.get("root_cause", ""),
            recommended_action=report_result.get("recommended_action", ""),
            scheduled_maintenance=scheduled_dt,
            full_report=report_result.get("full_report", ""),
        )
        try:
            report_obj.pdf_file_path = generate_report_pdf(report_obj, prediction, reading)
            report_obj.save(update_fields=["pdf_file_path"])
        except Exception:
            # Keep prediction flow resilient even if PDF generation fails.
            report_obj.pdf_file_path = ""

        alert_obj = Alert.objects.create(
            prediction=prediction,
            severity=severity,
            message=f"{machine_id} predicted failure at {prediction.ensemble_probability:.1%} probability.",
        )

        if request.user.email:
            email_ok, _ = send_failure_alert_email(
                user_email=request.user.email,
                machine_id=machine_id,
                sensor_data=sensor_data,
                prediction=result,
                report=report_result,
                scheduled_maintenance=report_result.get(
                    "scheduled_maintenance_text", "Immediate maintenance required."
                ),
                timestamp=reading.timestamp.isoformat(),
                status=prediction.status,
                severity=severity,
            )
            report_obj.email_sent = email_ok
            report_obj.save(update_fields=["email_sent"])

        report_data = MaintenanceReportSerializer(report_obj, context={"request": request}).data
        alert_data = AlertSerializer(alert_obj).data

    return Response(
        {
            "reading_id": str(reading.id),
            "prediction": PredictionSerializer(prediction).data,
            "report": report_data,
            "alert": alert_data,
            "sensor_statuses": result.get("sensor_statuses", {}),
            "engineered_features": result.get("engineered_features", {}),
            "risk_layer": result.get("risk_layer", {}),
            "machine_encoding_note": result.get("machine_encoding_note"),
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def history(request):
    readings = (
        SensorReading.objects.filter(user=request.user)
        .select_related("prediction", "prediction__report")
        .order_by("-timestamp")[:100]
    )
    data = []
    for reading in readings:
        row = SensorReadingSerializer(reading).data
        prediction = getattr(reading, "prediction", None)
        if prediction:
            prediction_data = PredictionSerializer(prediction).data
            prediction_data["report_id"] = str(prediction.report.id) if hasattr(prediction, "report") else None
            row["prediction"] = prediction_data
        data.append(row)
    return Response(data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def alerts(request):
    include_resolved = request.query_params.get("include_resolved", "false").lower() == "true"
    queryset = Alert.objects.select_related("prediction__reading").filter(prediction__reading__user=request.user)
    if not include_resolved:
        queryset = queryset.filter(is_resolved=False)
    queryset = queryset.order_by("-created_at")[:50]
    return Response(AlertSerializer(queryset, many=True).data)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def machines(request):
    defaults = {"PUMP_1", "PUMP_2", "COMP_1", "COMP_2", "VALVE_1", "VALVE_2"}

    if request.method == "GET":
        saved = set(
            MachineRegistry.objects.filter(user=request.user).values_list("machine_id", flat=True)
        )
        from_readings = set(
            SensorReading.objects.filter(user=request.user).values_list("machine_id", flat=True).distinct()
        )
        machine_list = sorted(defaults | saved | from_readings)
        return Response(machine_list)

    machine_id = str(request.data.get("machine_id", "")).strip().upper()
    if not machine_id:
        return Response({"error": "machine_id is required."}, status=400)
    if len(machine_id) < 2 or len(machine_id) > 50:
        return Response({"error": "machine_id must be between 2 and 50 characters."}, status=400)

    created_obj, created = MachineRegistry.objects.get_or_create(
        user=request.user,
        machine_id=machine_id,
    )
    payload = MachineRegistrySerializer(created_obj).data
    payload["created"] = created
    return Response(payload, status=201 if created else 200)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def report_detail(request, pk):
    try:
        report = MaintenanceReport.objects.select_related("prediction__reading").get(
            pk=pk, prediction__reading__user=request.user
        )
        return Response(MaintenanceReportSerializer(report, context={"request": request}).data)
    except MaintenanceReport.DoesNotExist:
        return Response({"error": "Not found"}, status=404)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def report_download(request, pk):
    try:
        report = MaintenanceReport.objects.select_related("prediction__reading").get(
            pk=pk, prediction__reading__user=request.user
        )
    except MaintenanceReport.DoesNotExist:
        return Response({"error": "Not found"}, status=404)

    absolute_pdf = _ensure_report_pdf(report)
    if not absolute_pdf:
        return Response({"error": "PDF not available for this report."}, status=404)

    return FileResponse(
        absolute_pdf.open("rb"),
        as_attachment=True,
        filename=_build_report_download_filename(report),
        content_type="application/pdf",
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def report_email(request, pk):
    if not request.user.email:
        return Response({"error": "User does not have an email configured."}, status=400)

    try:
        report = MaintenanceReport.objects.select_related("prediction__reading").get(
            pk=pk, prediction__reading__user=request.user
        )
    except MaintenanceReport.DoesNotExist:
        return Response({"error": "Not found"}, status=404)

    prediction = report.prediction
    reading = prediction.reading
    report_payload = MaintenanceReportSerializer(report, context={"request": request}).data
    report_pdf_path = _ensure_report_pdf(report)

    email_ok, detail = send_maintenance_report_email(
        user_email=request.user.email,
        machine_id=reading.machine_id,
        timestamp=reading.timestamp.isoformat(),
        prediction_probability=prediction.ensemble_probability,
        status=prediction.status,
        report=report_payload,
        pdf_file_path=str(report_pdf_path) if report_pdf_path else None,
    )

    if email_ok:
        report.email_sent = True
        report.save(update_fields=["email_sent"])
        return Response({"message": "Report email sent.", "detail": detail, "email_sent": True})

    return Response({"error": "Report email failed.", "detail": detail, "email_sent": False}, status=502)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def timeline(request):
    machine_id = request.query_params.get("machine_id")
    try:
        days = max(1, min(int(request.query_params.get("days", 7)), 90))
    except ValueError:
        days = 7

    since = timezone.now() - timedelta(days=days)
    readings = SensorReading.objects.filter(user=request.user, timestamp__gte=since).select_related("prediction")
    if machine_id:
        readings = readings.filter(machine_id=machine_id)
    readings = readings.order_by("timestamp")

    data = []
    for reading in readings:
        prediction = getattr(reading, "prediction", None)
        data.append(
            {
                "timestamp": reading.timestamp.isoformat(),
                "machine_id": reading.machine_id,
                "temperature": reading.temperature,
                "pressure": reading.pressure,
                "vibration": reading.vibration,
                "flow_rate": reading.flow_rate,
                "humidity": reading.humidity,
                "failure": bool(prediction.predicted_failure) if prediction else False,
                "status": prediction.status if prediction else "healthy",
                "probability": prediction.ensemble_probability if prediction else 0.0,
            }
        )
    return Response(data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def kpi_stats(request):
    user_readings = SensorReading.objects.filter(user=request.user)
    total_readings = user_readings.count()
    user_predictions = Prediction.objects.filter(reading__user=request.user)
    total_failures = user_predictions.filter(predicted_failure=True).count()
    total_warnings = user_predictions.filter(status="warning").count()
    active_alerts = Alert.objects.filter(prediction__reading__user=request.user, is_resolved=False).count()
    machines_monitored = user_readings.values("machine_id").distinct().count()

    avg_probability = user_predictions.values_list("ensemble_probability", flat=True)
    avg_prob = (sum(avg_probability) / len(avg_probability)) if avg_probability else 0.0
    system_health_percent = max(0.0, min(100.0, round((1.0 - avg_prob) * 100.0, 2)))

    return Response(
        {
            "total_readings": total_readings,
            "total_failures": total_failures,
            "total_warnings": total_warnings,
            "active_alerts": active_alerts,
            "machines_monitored": machines_monitored,
            # Aliases for dashboards that expect these keys.
            "total_machines": machines_monitored,
            "failures_detected": total_failures,
            "system_health_percent": system_health_percent,
            "system_health": system_health_percent,
        }
    )
