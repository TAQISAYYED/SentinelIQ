from __future__ import annotations

from typing import Iterable

import numpy as np
import pandas as pd

BASE_FEATURE_COLUMNS = [
    "temperature",
    "pressure",
    "vibration",
    "flow_rate",
    "humidity",
]

ENGINEERED_FEATURE_COLUMNS = [
    "temp_pressure_ratio",
    "vibration_flow_ratio",
    "stress_index",
]

MODEL_FEATURE_COLUMNS = ["machine_id_encoded", *BASE_FEATURE_COLUMNS, *ENGINEERED_FEATURE_COLUMNS]

EPSILON = 1e-6


def validate_required_columns(columns: Iterable[str]) -> None:
    required = {"machine_id", *BASE_FEATURE_COLUMNS}
    missing = required - set(columns)
    if missing:
        raise ValueError(f"Missing required columns: {', '.join(sorted(missing))}")


def add_engineered_features(frame: pd.DataFrame) -> pd.DataFrame:
    df = frame.copy()
    df["temp_pressure_ratio"] = df["temperature"] / (df["pressure"] + EPSILON)
    df["vibration_flow_ratio"] = df["vibration"] / (df["flow_rate"] + EPSILON)
    df["stress_index"] = df["temperature"] * df["vibration"]

    for col in ENGINEERED_FEATURE_COLUMNS:
        df[col] = df[col].replace([np.inf, -np.inf], np.nan).fillna(0.0)

    return df
