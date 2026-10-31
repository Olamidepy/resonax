"""Controlled, labelled data corruption for RQ3.

Each function copies the input and corrupts a set fraction of it with a fixed
random seed, imitating problems found in hand-kept maintenance records. Every
result produced with these functions must be reported as simulated corruption.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

UNITS = {"Oil_temperature": "C", "Motor_current": "A", "TP2": "bar", "TP3": "bar", "H1": "bar",
         "DV_pressure": "bar", "Reservoirs": "bar"}


def add_missing(df: pd.DataFrame, cols: list[str], rate: float, seed: int = 0) -> pd.DataFrame:
    out = df.copy()
    rng = np.random.default_rng(seed)
    for c in cols:
        mask = rng.random(len(out)) < rate
        out.loc[mask, c] = np.nan
    return out


def add_unit_text(df: pd.DataFrame, cols: list[str], rate: float, seed: int = 1) -> pd.DataFrame:
    """Store a fraction of values as text with units, e.g. 64.2 -> '64.2 C'."""
    out = df.copy()
    rng = np.random.default_rng(seed)
    for c in cols:
        out[c] = out[c].astype(object)
        mask = (rng.random(len(out)) < rate) & out[c].notna().to_numpy()
        out.loc[mask, c] = [f"{v} {UNITS.get(c, '')}".strip() for v in out.loc[mask, c]]
    return out


def add_duplicates(df: pd.DataFrame, rate: float, seed: int = 2) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    n = int(round(rate * len(df)))
    dup = df.iloc[rng.choice(len(df), size=n, replace=False)] if n else df.iloc[:0]
    return pd.concat([df, dup]).sort_values("timestamp").reset_index(drop=True)


def flip_labels(labels: pd.Series, rate: float, seed: int = 3) -> pd.Series:
    rng = np.random.default_rng(seed)
    out = labels.copy()
    mask = rng.random(len(out)) < rate
    out[mask] = 1 - out[mask]
    return out


def corrupt_raw(df: pd.DataFrame, cols: list[str], rate: float, seed: int = 0) -> pd.DataFrame:
    """Missing values, unit text and duplicates together, each at `rate`."""
    if rate <= 0:
        return df.copy()
    out = add_missing(df, cols, rate, seed)
    out = add_unit_text(out, cols, rate, seed + 1)
    return add_duplicates(out, rate, seed + 2)
