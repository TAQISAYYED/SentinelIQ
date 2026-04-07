from rest_framework import serializers
from django.contrib.auth.models import User
from .models import SensorReading, Prediction, MaintenanceReport, Alert, MachineRegistry

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name']

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'first_name', 'last_name']
    def create(self, validated_data):
        return User.objects.create_user(**validated_data)

class SensorReadingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SensorReading
        fields = '__all__'
        read_only_fields = ['id', 'timestamp', 'user']

class PredictionSerializer(serializers.ModelSerializer):
    reading = SensorReadingSerializer(read_only=True)
    class Meta:
        model = Prediction
        fields = '__all__'

class MaintenanceReportSerializer(serializers.ModelSerializer):
    temperature_analysis = serializers.SerializerMethodField()
    failure_explanation = serializers.SerializerMethodField()
    maintenance_time_prediction = serializers.SerializerMethodField()
    final_status_summary = serializers.SerializerMethodField()
    maintenance_schedule = serializers.SerializerMethodField()
    pdf_download_url = serializers.SerializerMethodField()

    def get_temperature_analysis(self, obj):
        reading = getattr(getattr(obj, "prediction", None), "reading", None)
        if not reading:
            return None
        safe_temp = 90.0
        current = float(reading.temperature)
        diff = current - safe_temp
        direction = "ABOVE" if diff > 0 else "below"
        return (
            f"Current temperature is {current:.1f}C which is {abs(diff):.1f}C "
            f"{direction} safe limit ({safe_temp:.0f}C)."
        )

    def get_failure_explanation(self, obj):
        prediction = getattr(obj, "prediction", None)
        reading = getattr(prediction, "reading", None)
        if not prediction or not reading:
            return None

        signals = []
        if float(reading.temperature) > 90:
            signals.append("temperature above threshold")
        if float(reading.pressure) > 230:
            signals.append("pressure above threshold")
        if float(reading.vibration) > 0.5:
            signals.append("vibration above threshold")
        if float(reading.flow_rate) < 115:
            signals.append("flow rate below threshold")
        if float(reading.humidity) > 50:
            signals.append("humidity above threshold")

        importance = prediction.feature_importance or {}
        if isinstance(importance, dict) and importance:
            top = sorted(importance.items(), key=lambda item: abs(float(item[1])), reverse=True)[:3]
            contributor_text = ", ".join(f"{name} ({float(score):.3f})" for name, score in top)
        else:
            contributor_text = "feature contribution data unavailable"

        signal_text = ", ".join(signals) if signals else "no major threshold breach"
        return (
            f"Model predicted {prediction.status} due to {signal_text}. "
            f"Top contributors: {contributor_text}."
        )

    def get_maintenance_time_prediction(self, obj):
        prediction = getattr(obj, "prediction", None)
        reading = getattr(prediction, "reading", None)
        if not prediction or not reading:
            return None

        status = str(prediction.status or "").lower()
        temp = float(reading.temperature)
        vibration = float(reading.vibration)
        pressure = float(reading.pressure)

        if status == "critical" or temp >= 95 or vibration >= 0.75:
            return "Machine can operate safely for approximately 2-4 hours before maintenance is required."
        if status == "warning" or temp > 90 or vibration > 0.55 or pressure > 230:
            return "Machine can operate safely for approximately 6-8 hours before maintenance is required."
        return "Machine can operate safely for approximately 24-48 hours with active monitoring."

    def get_final_status_summary(self, obj):
        prediction = getattr(obj, "prediction", None)
        if not prediction:
            return None
        return (
            f"Final status is {str(prediction.status).upper()} at "
            f"{float(prediction.ensemble_probability):.1%} failure probability."
        )

    def get_maintenance_schedule(self, obj):
        if obj.scheduled_maintenance:
            return obj.scheduled_maintenance.isoformat()
        return "Not scheduled"

    def get_pdf_download_url(self, obj):
        if not obj.pdf_file_path:
            return None
        request = self.context.get("request")
        relative = f"/api/report/{obj.id}/download/"
        return request.build_absolute_uri(relative) if request else relative

    class Meta:
        model = MaintenanceReport
        fields = '__all__'

class AlertSerializer(serializers.ModelSerializer):
    machine_id = serializers.SerializerMethodField()
    timestamp = serializers.SerializerMethodField()
    prediction = PredictionSerializer(read_only=True)

    def get_machine_id(self, obj):
        if obj.prediction and obj.prediction.reading:
            return obj.prediction.reading.machine_id
        return None

    def get_timestamp(self, obj):
        return obj.created_at

    class Meta:
        model = Alert
        fields = '__all__'


class MachineRegistrySerializer(serializers.ModelSerializer):
    class Meta:
        model = MachineRegistry
        fields = ['id', 'machine_id', 'created_at']
