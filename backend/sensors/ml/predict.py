from __future__ import annotations

from pathlib import Path

import joblib
import pandas as pd

from .features import MODEL_FEATURE_COLUMNS, add_engineered_features

BASE_DIR = Path(__file__).resolve().parent

RF_MODEL_PATH = BASE_DIR / "rf_model.pkl"
LEGACY_MODEL_PATH = BASE_DIR / "model.pkl"
XGB_MODEL_PATH = BASE_DIR / "xgb_model.pkl"
LABEL_ENCODER_PATH = BASE_DIR / "label_encoder.pkl"


def _safe_load(path: Path):
    if path.exists():
        return joblib.load(path)
    return None


rf_model = _safe_load(RF_MODEL_PATH) or _safe_load(LEGACY_MODEL_PATH)
xgb_model = _safe_load(XGB_MODEL_PATH)
label_encoder = _safe_load(LABEL_ENCODER_PATH)


def _get_positive_proba(model, features):
    if model is None:
        return None

    probs = model.predict_proba(features)
    classes = list(model.classes_)
    positive_idx = classes.index(1) if 1 in classes else None

    if positive_idx is None:
        return float(probs[0][0]) if len(classes) == 1 and classes[0] == 1 else 0.0
    return float(probs[0][positive_idx])


def _status_from_probability(probability):
    if probability > 0.8:
        return "critical"
    if probability > 0.6:
        return "warning"
    return "healthy"


def _sensor_level(value, high_threshold, low_threshold=None):
    if low_threshold is not None and value < low_threshold:
        return "low"
    if value > high_threshold:
        return "high"
    return "normal"


def _encode_machine_id(machine_id: str):
    if label_encoder is None:
        return 0, "Machine label encoder missing; using fallback machine encoding."

    machine_id = str(machine_id).strip()
    classes = label_encoder.classes_.tolist()
    if machine_id in classes:
        return int(label_encoder.transform([machine_id])[0]), None

    # Fallback for user-added machines before retraining.
    if not classes:
        return 0, f"Machine '{machine_id}' unknown and encoder has no classes. Using fallback encoding."
    mapped_index = abs(hash(machine_id)) % len(classes)
    mapped_to = classes[mapped_index]
    return mapped_index, (
        f"Machine '{machine_id}' is new. Mapped to learned profile '{mapped_to}' for inference. "
        "Retrain model for best accuracy."
    )


def _build_feature_row(machine_id, temperature, pressure, vibration, flow_rate, humidity):
    machine_encoded, note = _encode_machine_id(machine_id)

    base = pd.DataFrame(
        [
            {
                "machine_id": machine_encoded,  # legacy model support
                "machine_id_encoded": machine_encoded,
                "temperature": float(temperature),
                "pressure": float(pressure),
                "vibration": float(vibration),
                "flow_rate": float(flow_rate),
                "humidity": float(humidity),
            }
        ]
    )
    frame = add_engineered_features(base)
    return frame, note


def _select_features_for_model(model, feature_row):
    if model is None:
        return None, []

    if hasattr(model, "feature_names_in_"):
        expected = list(model.feature_names_in_)
    else:
        expected = MODEL_FEATURE_COLUMNS

    missing = [col for col in expected if col not in feature_row.columns]
    if missing:
        raise ValueError(f"Model expects missing feature columns: {missing}")

    return feature_row[expected], expected


def _feature_importance_dict(model, feature_names):
    if model is None or not hasattr(model, "feature_importances_"):
        return {}
    values = model.feature_importances_.tolist()
    return {
        name: float(values[idx]) if idx < len(values) else 0.0
        for idx, name in enumerate(feature_names)
    }


def _calibrate_probability(base_probability, temperature, pressure, vibration, flow_rate, humidity):
    """
    Apply deterministic safety thresholds on top of model probability.
    This keeps ML output as the core signal while adding guardrails for
    clearly unsafe operating conditions.
    """
    adjustments = {}

    temp_excess = max(0.0, float(temperature) - 90.0)
    if temp_excess > 0:
        adjustments["temperature"] = min(0.18, temp_excess * 0.01)

    pressure_excess = max(0.0, float(pressure) - 230.0)
    if pressure_excess > 0:
        adjustments["pressure"] = min(0.1, pressure_excess / 300.0)

    vibration_excess = max(0.0, float(vibration) - 0.5)
    if vibration_excess > 0:
        adjustments["vibration"] = min(0.16, vibration_excess * 0.3)

    flow_deficit = max(0.0, 115.0 - float(flow_rate))
    if flow_deficit > 0:
        adjustments["flow_rate"] = min(0.08, flow_deficit / 200.0)

    humidity_excess = max(0.0, float(humidity) - 50.0)
    if humidity_excess > 0:
        adjustments["humidity"] = min(0.04, humidity_excess / 500.0)

    total_adjustment = float(sum(adjustments.values()))
    calibrated = min(0.99, max(0.01, float(base_probability) + total_adjustment))
    rounded_adjustments = {key: float(round(value, 4)) for key, value in adjustments.items()}

    return calibrated, float(round(total_adjustment, 4)), rounded_adjustments


def predict(machine_id, temperature, pressure, vibration, flow_rate, humidity):
    try:
        if rf_model is None:
            raise RuntimeError("Missing RF model artifact.")

        feature_row, encoding_note = _build_feature_row(
            machine_id, temperature, pressure, vibration, flow_rate, humidity
        )
        rf_features, rf_feature_names = _select_features_for_model(rf_model, feature_row)
        xgb_features, xgb_feature_names = _select_features_for_model(xgb_model, feature_row)

        rf_prob = _get_positive_proba(rf_model, rf_features)
        xgb_prob = _get_positive_proba(xgb_model, xgb_features)
        if xgb_prob is None:
            xgb_prob = rf_prob

        base_ensemble_prob = float((rf_prob + xgb_prob) / 2.0)
        calibrated_prob, risk_adjustment, risk_adjustments = _calibrate_probability(
            base_ensemble_prob,
            temperature=temperature,
            pressure=pressure,
            vibration=vibration,
            flow_rate=flow_rate,
            humidity=humidity,
        )
        # Align failure and status semantics:
        # warning/critical are considered actionable failure risk.
        predicted_failure = calibrated_prob > 0.6
        status = _status_from_probability(calibrated_prob)

        importance_source = xgb_model if xgb_model is not None else rf_model
        importance_features = xgb_feature_names if xgb_model is not None else rf_feature_names
        feature_importance = _feature_importance_dict(importance_source, importance_features)

        temp = float(temperature)
        pres = float(pressure)
        vib = float(vibration)
        flow = float(flow_rate)
        hum = float(humidity)
        sensor_statuses = {
            "temperature": _sensor_level(temp, high_threshold=92),
            "pressure": _sensor_level(pres, high_threshold=230),
            "vibration": _sensor_level(vib, high_threshold=0.5),
            "flow_rate": _sensor_level(flow, high_threshold=150, low_threshold=115),
            "humidity": _sensor_level(hum, high_threshold=50),
        }

        return {
            "rf_probability": float(rf_prob),
            "xgb_probability": float(xgb_prob),
            "ensemble_probability": calibrated_prob,
            "raw_ensemble_probability": base_ensemble_prob,
            "predicted_failure": bool(predicted_failure),
            "status": status,
            "feature_importance": feature_importance,
            "sensor_statuses": sensor_statuses,
            "risk_layer": {
                "base_probability": base_ensemble_prob,
                "risk_adjustment": risk_adjustment,
                "calibrated_probability": calibrated_prob,
                "adjustments_by_sensor": risk_adjustments,
            },
            "engineered_features": {
                "temp_pressure_ratio": float(feature_row.iloc[0]["temp_pressure_ratio"]),
                "vibration_flow_ratio": float(feature_row.iloc[0]["vibration_flow_ratio"]),
                "stress_index": float(feature_row.iloc[0]["stress_index"]),
            },
            "machine_encoding_note": encoding_note,
        }

    except Exception as exc:
        return {
            "rf_probability": 0.0,
            "xgb_probability": 0.0,
            "ensemble_probability": 0.0,
            "predicted_failure": False,
            "status": "healthy",
            "feature_importance": {},
            "sensor_statuses": {},
            "engineered_features": {},
            "machine_encoding_note": None,
            "error": str(exc),
        }
