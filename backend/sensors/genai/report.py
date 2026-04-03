from __future__ import annotations

import json
import os

from django.conf import settings

try:
    from groq import Groq
except Exception:  # pragma: no cover - optional runtime dependency
    Groq = None

SAFE_TEMPERATURE_C = 90.0


def _temperature_analysis(sensor_data: dict):
    current_temp = float(sensor_data.get("temperature", 0.0))
    temp_diff = current_temp - SAFE_TEMPERATURE_C
    direction = "ABOVE" if temp_diff > 0 else "below"
    summary = (
        f"Current temperature is {current_temp:.1f}C which is {abs(temp_diff):.1f}C "
        f"{direction} safe limit ({SAFE_TEMPERATURE_C:.0f}C)."
    )
    return {
        "current_temperature": round(current_temp, 2),
        "max_allowed_temperature": SAFE_TEMPERATURE_C,
        "temperature_difference": round(temp_diff, 2),
        "summary": summary,
    }


def _top_feature_contributors(prediction: dict, limit: int = 3):
    feature_importance = prediction.get("feature_importance") or {}
    if not isinstance(feature_importance, dict):
        return []

    ordered = sorted(feature_importance.items(), key=lambda item: abs(float(item[1])), reverse=True)
    contributors = []
    for name, value in ordered[:limit]:
        contributors.append(f"{name} ({float(value):.3f})")
    return contributors


def _failure_explanation(sensor_data: dict, prediction: dict):
    status = str(prediction.get("status", "healthy")).lower()
    temp = float(sensor_data.get("temperature", 0))
    pressure = float(sensor_data.get("pressure", 0))
    vibration = float(sensor_data.get("vibration", 0))
    flow_rate = float(sensor_data.get("flow_rate", 0))
    humidity = float(sensor_data.get("humidity", 0))

    abnormal_signals = []
    if temp > 90:
        abnormal_signals.append("temperature above safety threshold")
    if pressure > 230:
        abnormal_signals.append("pressure above expected operating band")
    if vibration > 0.5:
        abnormal_signals.append("high vibration signature")
    if flow_rate < 115:
        abnormal_signals.append("flow rate drop")
    if humidity > 50:
        abnormal_signals.append("high ambient humidity")

    contributors = _top_feature_contributors(prediction)
    contributor_text = ", ".join(contributors) if contributors else "feature contribution data unavailable"
    signal_text = ", ".join(abnormal_signals) if abnormal_signals else "no major abnormal sensor spike"

    return (
        f"Model classified status as {status}. Primary observed signals: {signal_text}. "
        f"Top contributing model features: {contributor_text}."
    )


def _estimate_runtime_and_action(sensor_data: dict, prediction: dict):
    status = str(prediction.get("status", "healthy")).lower()
    temp = float(sensor_data.get("temperature", 0))
    pressure = float(sensor_data.get("pressure", 0))
    vibration = float(sensor_data.get("vibration", 0))

    if status == "critical" or temp >= 95 or vibration >= 0.75:
        return (
            "Machine can operate safely for approximately 2-4 hours before maintenance is required.",
            "Immediate maintenance",
            "Immediate maintenance window (within 2 hours).",
        )
    if status == "warning" or temp > 90 or vibration > 0.55 or pressure > 230:
        return (
            "Machine can operate safely for approximately 6-8 hours before maintenance is required.",
            "Scheduled maintenance",
            "Maintenance window within 8 hours.",
        )
    return (
        "Machine can operate safely for approximately 24-48 hours with active monitoring.",
        "Monitor condition",
        "Routine maintenance cycle.",
    )


def _build_full_report(
    machine_id: str,
    probability: float,
    status: str,
    root_cause: str,
    recommended_action: str,
    maintenance_schedule: str,
    temperature_summary: str,
    failure_explanation: str,
    maintenance_time_prediction: str,
):
    return (
        f"Machine: {machine_id}\n"
        f"Predicted failure probability: {probability:.1%}\n"
        f"Status: {status}\n"
        f"Temperature analysis: {temperature_summary}\n"
        f"Failure explanation: {failure_explanation}\n"
        f"Root cause: {root_cause}\n"
        f"Recommended action: {recommended_action}\n"
        f"Maintenance time prediction: {maintenance_time_prediction}\n"
        f"Maintenance schedule: {maintenance_schedule}"
    )


def _enrich_report(machine_id: str, sensor_data: dict, prediction: dict, base_report: dict):
    probability = float(prediction.get("ensemble_probability", 0.0))
    status = str(prediction.get("status", "healthy")).lower()
    temperature = _temperature_analysis(sensor_data)
    explanation = _failure_explanation(sensor_data, prediction)
    runtime_text, recommendation_level, default_schedule = _estimate_runtime_and_action(sensor_data, prediction)

    root_cause = base_report.get("root_cause") or "No dominant abnormal signal identified."
    recommended_action = base_report.get("recommended_action") or recommendation_level
    schedule_text = (
        base_report.get("scheduled_maintenance_text")
        or base_report.get("maintenance_schedule")
        or default_schedule
    )

    final_summary = (
        f"Final status is {status.upper()} at {probability:.1%} probability. "
        f"Recommended mode: {recommendation_level}."
    )

    full_report = base_report.get("full_report") or _build_full_report(
        machine_id=machine_id,
        probability=probability,
        status=status,
        root_cause=root_cause,
        recommended_action=recommended_action,
        maintenance_schedule=schedule_text,
        temperature_summary=temperature["summary"],
        failure_explanation=explanation,
        maintenance_time_prediction=runtime_text,
    )

    enriched = dict(base_report)
    enriched.update(
        {
            "root_cause": root_cause,
            "recommended_action": recommended_action,
            "scheduled_maintenance_text": schedule_text,
            "maintenance_schedule": schedule_text,
            "temperature_analysis": temperature,
            "failure_explanation": explanation,
            "maintenance_time_prediction": runtime_text,
            "maintenance_recommendation": recommendation_level,
            "final_status_summary": final_summary,
            "full_report": full_report,
        }
    )
    return enriched


def _fallback_report(machine_id, sensor_data, prediction):
    probability = float(prediction.get("ensemble_probability", 0.0))
    severity = prediction.get("status", "healthy")

    temp = float(sensor_data.get("temperature", 0))
    pressure = float(sensor_data.get("pressure", 0))
    vibration = float(sensor_data.get("vibration", 0))
    flow_rate = float(sensor_data.get("flow_rate", 0))
    humidity = float(sensor_data.get("humidity", 0))

    root_cause_parts = []
    if temp > 92:
        root_cause_parts.append("elevated temperature")
    if pressure > 230:
        root_cause_parts.append("high pressure")
    if vibration > 0.5:
        root_cause_parts.append("abnormal vibration")
    if flow_rate < 115:
        root_cause_parts.append("reduced flow rate")
    if humidity > 50:
        root_cause_parts.append("high ambient humidity")

    if not root_cause_parts:
        root_cause = "No dominant abnormal sensor signal identified."
    else:
        root_cause = f"Likely driven by {', '.join(root_cause_parts)}."

    maintenance_time_prediction, recommendation_level, schedule_text = _estimate_runtime_and_action(
        sensor_data,
        prediction,
    )
    if severity == "critical":
        recommended = (
            "Immediately isolate the unit, inspect bearings and seals, verify pressure relief path, "
            "and perform thermal and vibration diagnostics before restart."
        )
    elif severity == "warning":
        recommended = (
            "Schedule targeted inspection, recalibrate sensors, and monitor trend every 30 minutes "
            "until stability is restored."
        )
    else:
        recommended = "Maintain normal operation and continue periodic monitoring."

    temperature = _temperature_analysis(sensor_data)
    failure_explanation = _failure_explanation(sensor_data, prediction)
    full_report = _build_full_report(
        machine_id=machine_id,
        probability=probability,
        status=severity,
        root_cause=root_cause,
        recommended_action=recommended,
        maintenance_schedule=schedule_text,
        temperature_summary=temperature["summary"],
        failure_explanation=failure_explanation,
        maintenance_time_prediction=maintenance_time_prediction,
    )

    return {
        "root_cause": root_cause,
        "recommended_action": recommended,
        "scheduled_maintenance_text": schedule_text,
        "maintenance_schedule": schedule_text,
        "temperature_analysis": temperature,
        "failure_explanation": failure_explanation,
        "maintenance_time_prediction": maintenance_time_prediction,
        "maintenance_recommendation": recommendation_level,
        "final_status_summary": f"Final status is {str(severity).upper()} at {probability:.1%} probability.",
        "full_report": full_report,
        "provider": "fallback",
    }


def _build_prompt(machine_id, sensor_data, prediction):
    return f"""
You are an industrial predictive-maintenance assistant.
Analyze this machine event and return STRICT JSON only with keys:
root_cause, recommended_action, scheduled_maintenance_text, full_report.

Machine ID: {machine_id}
Sensor Data: {json.dumps(sensor_data)}
Prediction: {json.dumps(prediction)}
"""


def _call_groq(machine_id, sensor_data, prediction):
    api_key = getattr(settings, "GROQ_API_KEY", "") or os.getenv("GROQ_API_KEY", "")
    if not api_key or Groq is None:
        return None

    model_name = getattr(settings, "GROQ_MODEL", "llama-3.3-70b-versatile")
    client = Groq(api_key=api_key)
    response = client.chat.completions.create(
        model=model_name,
        temperature=0.2,
        messages=[
            {"role": "system", "content": "Return concise JSON only."},
            {"role": "user", "content": _build_prompt(machine_id, sensor_data, prediction)},
        ],
    )
    content = (response.choices[0].message.content or "").strip()
    if not content:
        return None

    try:
        data = json.loads(content)
    except json.JSONDecodeError:
        return None

    required = {"root_cause", "recommended_action", "scheduled_maintenance_text", "full_report"}
    if not required.issubset(data.keys()):
        return None

    data["maintenance_schedule"] = data.get("scheduled_maintenance_text")
    data["provider"] = "groq"
    return data


def generate_report(machine_id: str, sensor_data: dict, prediction: dict) -> dict:
    """
    Generate a maintenance report.
    Returns dict with root_cause, recommended_action, scheduled_maintenance_text, full_report.
    """
    try:
        groq_report = _call_groq(machine_id, sensor_data, prediction)
        if groq_report:
            return _enrich_report(machine_id, sensor_data, prediction, groq_report)
    except Exception:
        # Controlled fallback for any provider/runtime failures.
        pass

    fallback = _fallback_report(machine_id, sensor_data, prediction)
    return _enrich_report(machine_id, sensor_data, prediction, fallback)
