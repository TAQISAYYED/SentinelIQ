from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

from .features import MODEL_FEATURE_COLUMNS, add_engineered_features, validate_required_columns

try:
    from xgboost import XGBClassifier
except Exception:  # pragma: no cover - optional fallback when xgboost is unavailable
    XGBClassifier = None


BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "synthetic_data.csv"
RF_MODEL_PATH = BASE_DIR / "rf_model.pkl"
XGB_MODEL_PATH = BASE_DIR / "xgb_model.pkl"
LEGACY_MODEL_PATH = BASE_DIR / "model.pkl"
ENCODER_PATH = BASE_DIR / "label_encoder.pkl"
METADATA_PATH = BASE_DIR / "model_metadata.json"


def positive_class_proba(model, data):
    probabilities = model.predict_proba(data)
    classes = list(model.classes_)
    positive_index = classes.index(1) if 1 in classes else 0
    return probabilities[:, positive_index]


def compute_metrics(y_true, proba):
    preds = (proba >= 0.5).astype(int)
    metrics = {
        "accuracy": float(accuracy_score(y_true, preds)),
        "f1": float(f1_score(y_true, preds, zero_division=0)),
    }
    if len(np.unique(y_true)) > 1:
        metrics["roc_auc"] = float(roc_auc_score(y_true, proba))
    else:
        metrics["roc_auc"] = None
    return metrics


def main():
    if not DATASET_PATH.exists():
        raise FileNotFoundError(f"Dataset not found: {DATASET_PATH}")

    df = pd.read_csv(DATASET_PATH)
    validate_required_columns(df.columns)
    if "failure" not in df.columns:
        raise ValueError("Dataset missing 'failure' column.")

    encoder = LabelEncoder()
    df["machine_id_encoded"] = encoder.fit_transform(df["machine_id"].astype(str))
    df = add_engineered_features(df)
    df["failure"] = df["failure"].astype(int)

    class_counts = df["failure"].value_counts().to_dict()
    if len(class_counts) < 2:
        raise ValueError(
            f"Dataset has only one class in 'failure': {class_counts}. Regenerate data before training."
        )

    X = df[MODEL_FEATURE_COLUMNS]
    y = df["failure"]

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=42,
        stratify=y,
    )

    rf_model = RandomForestClassifier(
        n_estimators=300,
        max_depth=10,
        min_samples_leaf=2,
        random_state=42,
        class_weight="balanced",
    )
    rf_model.fit(X_train, y_train)
    rf_proba = positive_class_proba(rf_model, X_test)
    rf_metrics = compute_metrics(y_test, rf_proba)

    xgb_model = None
    xgb_metrics = None
    ensemble_metrics = None

    if XGBClassifier is not None:
        xgb_model = XGBClassifier(
            n_estimators=300,
            max_depth=6,
            learning_rate=0.05,
            subsample=0.9,
            colsample_bytree=0.9,
            eval_metric="logloss",
            random_state=42,
        )
        xgb_model.fit(X_train, y_train)
        xgb_proba = positive_class_proba(xgb_model, X_test)
        xgb_metrics = compute_metrics(y_test, xgb_proba)
        ensemble_metrics = compute_metrics(y_test, (rf_proba + xgb_proba) / 2.0)

    joblib.dump(rf_model, RF_MODEL_PATH)
    joblib.dump(rf_model, LEGACY_MODEL_PATH)  # Backward compatibility.
    if xgb_model is not None:
        joblib.dump(xgb_model, XGB_MODEL_PATH)
    joblib.dump(encoder, ENCODER_PATH)

    metadata = {
        "dataset_path": str(DATASET_PATH),
        "model_features": MODEL_FEATURE_COLUMNS,
        "class_distribution": class_counts,
        "rf_metrics": rf_metrics,
        "xgb_metrics": xgb_metrics,
        "ensemble_metrics": ensemble_metrics,
    }
    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    print("Model training complete.")
    print(f"Failure class distribution: {class_counts}")
    print(f"RF Metrics: {rf_metrics}")
    if xgb_metrics:
        print(f"XGB Metrics: {xgb_metrics}")
        print(f"Ensemble Metrics: {ensemble_metrics}")
    print(f"Artifacts saved to: {BASE_DIR}")


if __name__ == "__main__":
    main()
