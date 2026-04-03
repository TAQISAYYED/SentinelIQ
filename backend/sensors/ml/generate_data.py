from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

NUM_ROWS = 10000
MACHINES = ["PUMP_1", "PUMP_2", "COMP_1", "COMP_2", "VALVE_1", "VALVE_2"]
MACHINE_RISK_FACTOR = {
    "PUMP_1": 0.05,
    "PUMP_2": 0.08,
    "COMP_1": 0.12,
    "COMP_2": 0.15,
    "VALVE_1": 0.04,
    "VALVE_2": 0.06,
}


def clip(value, low, high):
    return max(low, min(high, value))


def build_row(index, start_time, rng):
    timestamp = start_time + timedelta(minutes=index * 10)
    machine_id = rng.choice(MACHINES)

    temperature = clip(rng.normal(82, 9), 60, 110)
    pressure = clip(rng.normal(205, 22), 150, 280)
    vibration = clip(rng.normal(0.33, 0.12), 0.08, 0.9)
    flow_rate = clip(rng.normal(123, 12), 85, 160)
    humidity = clip(rng.normal(45, 6), 25, 65)

    # Risk score to keep both failure and non-failure samples.
    risk_signal = (
        1.7 * (temperature - 86) / 20
        + 1.4 * (pressure - 215) / 35
        + 1.9 * (vibration - 0.38) / 0.18
        + 1.3 * (118 - flow_rate) / 20
        + 0.7 * (humidity - 48) / 12
        + MACHINE_RISK_FACTOR[machine_id]
    )

    failure_prob = 1.0 / (1.0 + np.exp(-(risk_signal - 1.65)))
    failure = int(rng.random() < failure_prob)

    return [
        timestamp,
        machine_id,
        round(float(temperature), 4),
        round(float(pressure), 4),
        round(float(vibration), 4),
        round(float(flow_rate), 4),
        round(float(humidity), 4),
        failure,
    ]


def main():
    rng = np.random.default_rng(seed=42)
    start_time = datetime(2026, 1, 1)

    rows = [build_row(i, start_time, rng) for i in range(NUM_ROWS)]

    df = pd.DataFrame(
        rows,
        columns=[
            "timestamp",
            "machine_id",
            "temperature",
            "pressure",
            "vibration",
            "flow_rate",
            "humidity",
            "failure",
        ],
    )

    output_path = Path(__file__).resolve().parent / "synthetic_data.csv"
    df.to_csv(output_path, index=False)

    failure_ratio = df["failure"].mean() * 100
    print(f"Dataset created successfully at: {output_path}")
    print(f"Rows: {len(df)} | Failure ratio: {failure_ratio:.2f}%")


if __name__ == "__main__":
    main()
