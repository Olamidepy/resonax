"""A small synthetic stand-in for MetroPT-3, used ONLY for tests and the pipeline demo.

It has the same columns as MetroPT-3 and a few injected failures, preceded by a
slow rise in oil temperature and motor current. Nothing produced from this data
is a research result.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from .config import ANALOG, DIGITAL


def make_synthetic(days: int = 20, freq: str = "1min", failure_days=(5, 11, 16),
                   seed: int = 0) -> tuple[pd.DataFrame, pd.DataFrame]:
    rng = np.random.default_rng(seed)
    t = pd.date_range("2020-02-01", periods=int(pd.Timedelta(f"{days}D") / pd.Timedelta(freq)), freq=freq)
    n = len(t)
    base = {"TP2": 8.0, "TP3": 8.9, "H1": 8.8, "DV_pressure": 0.05, "Reservoirs": 8.9,
            "Oil_temperature": 62.0, "Motor_current": 4.0}
    df = pd.DataFrame({"timestamp": t})
    for c in ANALOG:
        df[c] = base[c] + rng.normal(0, 0.05 * max(base[c], 1), n)
    for c in DIGITAL:
        df[c] = (rng.random(n) < 0.5).astype(float)

    failures = []
    for d in failure_days:
        start = t[0] + pd.Timedelta(f"{d}D")
        end = start + pd.Timedelta("3h")
        ramp = (t >= start - pd.Timedelta("3h")) & (t < start)
        frac = ((t[ramp] - (start - pd.Timedelta("3h"))) / pd.Timedelta("3h")).to_numpy()
        df.loc[ramp, "Oil_temperature"] += 12 * frac
        df.loc[ramp, "Motor_current"] += 2.5 * frac
        df.loc[ramp, "TP2"] -= 0.8 * frac
        failures.append({"start": start, "end": end, "type": "synthetic"})
    return df, pd.DataFrame(failures)
