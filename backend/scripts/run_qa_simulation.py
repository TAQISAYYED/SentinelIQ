"""
QA simulation runner for SentinelIQ.

Sequence covered:
1) Generate sensor data for multiple machines with normal -> warning -> critical trend
2) Submit data through existing prediction API
3) Validate model output patterns
4) Validate report payloads and report-linked history fields
"""

from __future__ import annotations

import json
import os
import random
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path
from typing import Dict, List

import django


ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.contrib.auth import get_user_model  # noqa: E402
from django.utils import timezone  # noqa: E402
from rest_framework.test import APIClient  # noqa: E402

from sensors.models import Alert, MaintenanceReport, Prediction, SensorReading  # noqa: E402


@dataclass(frozen=True)
class StageProfile:
    expected_status: str
    count: int
    temperature: tuple[float, float]
    pressure: tuple[float, float]
    vibration: tuple[float, float]
    flow_rate: tuple[float, float]
    humidity: tuple[float, float]


MACHINES = ["QA_MACHINE_A", "QA_MACHINE_B", "QA_MACHINE_C"]

MACHINE_OFFSETS: Dict[str, Dict[str, float]] = {
    "QA_MACHINE_A": {"temperature": -1.5, "pressure": -4.5, "vibration": -0.02, "flow_rate": +2.0, "humidity": -1.2},
    "QA_MACHINE_B": {"temperature": +0.3, "pressure": +0.0, "vibration": +0.0, "flow_rate": +0.0, "humidity": +0.0},
    "QA_MACHINE_C": {"temperature": +1.2, "pressure": +5.2, "vibration": +0.03, "flow_rate": -2.5, "humidity": +1.5},
}

STAGES = [
    StageProfile(
        expected_status="healthy",
        count=5,
        temperature=(72.0, 84.0),
        pressure=(185.0, 214.0),
        vibration=(0.19, 0.42),
        flow_rate=(119.0, 141.0),
        humidity=(35.0, 48.0),
    ),
    StageProfile(
        expected_status="warning",
        count=5,
        temperature=(88.0, 95.0),
        pressure=(214.0, 236.0),
        vibration=(0.45, 0.59),
        flow_rate=(110.0, 121.0),
        humidity=(48.0, 56.0),
    ),
    StageProfile(
        expected_status="critical",
        count=5,
        temperature=(97.0, 109.5),
        pressure=(238.0, 274.0),
        vibration=(0.60, 0.77),
        flow_rate=(89.0, 109.0),
        humidity=(56.0, 65.0),
    ),
]


def sample_value(low: float, high: float, offset: float, jitter_scale: float = 0.25) -> float:
    """Create deterministic-ish but realistic telemetry values."""
    value = random.uniform(low, high) + offset + random.uniform(-jitter_scale, jitter_scale)
    return float(round(value, 4))


def build_payload(machine_id: str, stage: StageProfile) -> Dict[str, float | str]:
    offsets = MACHINE_OFFSETS[machine_id]
    return {
        "machine_id": machine_id,
        "temperature": sample_value(*stage.temperature, offsets["temperature"], jitter_scale=0.4),
        "pressure": sample_value(*stage.pressure, offsets["pressure"], jitter_scale=0.9),
        "vibration": sample_value(*stage.vibration, offsets["vibration"], jitter_scale=0.03),
        "flow_rate": sample_value(*stage.flow_rate, offsets["flow_rate"], jitter_scale=0.6),
        "humidity": sample_value(*stage.humidity, offsets["humidity"], jitter_scale=0.5),
    }


def set_event_timestamps(reading_id: str, target_ts):
    """Backfill created timestamps so charts have a visible timeline trend."""
    SensorReading.objects.filter(pk=reading_id).update(timestamp=target_ts)
    prediction = Prediction.objects.filter(reading_id=reading_id).first()
    if not prediction:
        return

    prediction_ts = target_ts + timedelta(seconds=3)
    Prediction.objects.filter(pk=prediction.id).update(created_at=prediction_ts)
    MaintenanceReport.objects.filter(prediction_id=prediction.id).update(created_at=prediction_ts + timedelta(seconds=2))
    Alert.objects.filter(prediction_id=prediction.id).update(created_at=prediction_ts + timedelta(seconds=1))


def ensure_user_and_login(client: APIClient):
    User = get_user_model()
    username = "qa_sim_user"
    password = "QaSimPass@2026"

    user, created = User.objects.get_or_create(username=username, defaults={"email": ""})
    if created or not user.check_password(password):
        user.set_password(password)
        user.email = ""
        user.save(update_fields=["password", "email"])

    login_resp = client.post(
        "/api/auth/login/",
        {"username": username, "email": username, "password": password},
        format="json",
    )
    if login_resp.status_code != 200:
        raise RuntimeError(f"Login failed: {login_resp.status_code} {login_resp.json()}")

    token = login_resp.json().get("access")
    if not token:
        raise RuntimeError("Login succeeded but no access token returned.")

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return user


def validate_report_payload(report_payload: Dict) -> Dict[str, bool]:
    return {
        "has_root_cause": bool(report_payload.get("root_cause")),
        "has_recommended_action": bool(report_payload.get("recommended_action")),
        "has_prediction_ref": bool(report_payload.get("prediction")),
        "has_created_timestamp": bool(report_payload.get("created_at")),
    }


def run():
    random.seed(20260403)

    client = APIClient()
    user = ensure_user_and_login(client)

    results: List[Dict] = []
    failures: List[Dict] = []
    report_ids: List[str] = []

    start_time = timezone.now() - timedelta(hours=8)

    for machine_idx, machine_id in enumerate(MACHINES):
        cursor = start_time + timedelta(minutes=machine_idx * 4)
        for stage in STAGES:
            for _ in range(stage.count):
                payload = build_payload(machine_id, stage)
                resp = client.post("/api/predict/", payload, format="json")

                if resp.status_code != 200:
                    failures.append(
                        {
                            "machine_id": machine_id,
                            "expected_status": stage.expected_status,
                            "status_code": resp.status_code,
                            "response": resp.json(),
                            "payload": payload,
                        }
                    )
                    cursor += timedelta(minutes=10)
                    continue

                body = resp.json()
                prediction = body.get("prediction") or {}
                reading_id = body.get("reading_id")
                if reading_id:
                    set_event_timestamps(reading_id, cursor)
                cursor += timedelta(minutes=10)

                report_id = (body.get("report") or {}).get("id")
                if report_id:
                    report_ids.append(report_id)

                results.append(
                    {
                        "machine_id": machine_id,
                        "expected_status": stage.expected_status,
                        "actual_status": str(prediction.get("status", "")).lower(),
                        "probability": float(prediction.get("ensemble_probability", 0.0)),
                        "predicted_failure": bool(prediction.get("predicted_failure", False)),
                        "timestamp": cursor.isoformat(),
                        "reading_id": reading_id,
                        "report_id": report_id,
                        "payload": payload,
                    }
                )

    # Timeline/history validation based on inserted machine ids.
    history_resp = client.get("/api/history/")
    history_data = history_resp.json() if history_resp.status_code == 200 else []
    history_subset = [row for row in history_data if row.get("machine_id") in MACHINES]

    # Report-detail validation.
    report_checks = []
    for report_id in sorted(set(report_ids)):
        detail_resp = client.get(f"/api/report/{report_id}/")
        if detail_resp.status_code != 200:
            report_checks.append({"report_id": report_id, "status_code": detail_resp.status_code, "valid": False})
            continue
        detail = detail_resp.json()
        checks = validate_report_payload(detail)
        report_checks.append(
            {
                "report_id": report_id,
                "status_code": 200,
                "valid": all(checks.values()),
                **checks,
            }
        )

    # Validate history rows contain report-download essentials.
    required_history_fields = ["machine_id", "temperature", "pressure", "vibration", "timestamp", "prediction"]
    history_validations = []
    for row in history_subset:
        pred = row.get("prediction") or {}
        history_validations.append(
            {
                "id": row.get("id"),
                "has_machine_name": bool(row.get("machine_id")),
                "has_sensor_values": all(row.get(k) is not None for k in ["temperature", "pressure", "vibration"]),
                "has_prediction_status": bool(pred.get("status")),
                "has_timestamp": bool(row.get("timestamp")),
                "has_report_link": bool(pred.get("report_id")),
            }
        )

    total = len(results)
    exact_matches = sum(1 for item in results if item["actual_status"] == item["expected_status"])
    exact_accuracy = (exact_matches / total * 100.0) if total else 0.0

    expected_critical = [item for item in results if item["expected_status"] == "critical"]
    critical_detected = [item for item in expected_critical if item["actual_status"] == "critical"]
    critical_detection_rate = (len(critical_detected) / len(expected_critical) * 100.0) if expected_critical else 0.0

    by_machine = defaultdict(lambda: Counter())
    for item in results:
        by_machine[item["machine_id"]]["entries"] += 1
        by_machine[item["machine_id"]][f"expected_{item['expected_status']}"] += 1
        by_machine[item["machine_id"]][f"actual_{item['actual_status']}"] += 1
        if item["actual_status"] == item["expected_status"]:
            by_machine[item["machine_id"]]["exact_match"] += 1

    summary = {
        "generated_at": timezone.now().isoformat(),
        "user": user.username,
        "machines": MACHINES,
        "entries_per_machine_target": sum(stage.count for stage in STAGES),
        "total_successful_predictions": total,
        "total_failed_predictions": len(failures),
        "exact_status_accuracy_percent": round(exact_accuracy, 2),
        "critical_detection_rate_percent": round(critical_detection_rate, 2),
        "per_machine_summary": {machine: dict(stats) for machine, stats in by_machine.items()},
        "prediction_failures": failures,
        "history_subset_count": len(history_subset),
        "history_validation_pass_rate_percent": round(
            (
                sum(
                    1
                    for item in history_validations
                    if all(
                        [
                            item["has_machine_name"],
                            item["has_sensor_values"],
                            item["has_prediction_status"],
                            item["has_timestamp"],
                        ]
                    )
                )
                / len(history_validations)
                * 100.0
            )
            if history_validations
            else 0.0,
            2,
        ),
        "report_count": len(report_checks),
        "report_validation_pass_rate_percent": round(
            (sum(1 for item in report_checks if item.get("valid")) / len(report_checks) * 100.0) if report_checks else 0.0,
            2,
        ),
        "report_checks_sample": report_checks[:10],
    }

    out_dir = ROOT / "qa_artifacts"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "qa_simulation_summary.json"
    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    print(json.dumps(summary, indent=2))
    print(f"\nSummary saved to: {out_path}")


if __name__ == "__main__":
    run()
