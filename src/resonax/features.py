"""Turn raw sensor readings into fixed time windows with summary features."""
from __future__ import annotations

import pandas as pd

from .config import ANALOG, DIGITAL


def make_windows(df: pd.DataFrame, window: str = "10min", analog=None, digital=None) -> pd.DataFrame:
    """Resample to fixed windows.

    Analog sensors get mean, std, min, max and the change in mean since the previous
    window (rate of change). Digital signals get their mean, i.e. the fraction of the
    window they were on. Windows with no readings are dropped.
    """
    analog = [c for c in (analog or ANALOG) if c in df.columns]
    digital = [c for c in (digital or DIGITAL) if c in df.columns]
    g = df.set_index("timestamp").resample(window)

    parts = []
    if analog:
        stats = g[analog].agg(["mean", "std", "min", "max"])
        stats.columns = [f"{c}_{s}" for c, s in stats.columns]
        for c in analog:
            stats[f"{c}_delta"] = stats[f"{c}_mean"].diff()
        parts.append(stats)
    if digital:
        dig = g[digital].mean()
        dig.columns = [f"{c}_on" for c in digital]
        parts.append(dig)

    out = pd.concat(parts, axis=1)
    counts = g.size()
    out = out[counts > 0]
    out = out.dropna(how="all")
    out.index.name = "window_start"
    return out.reset_index()


def feature_columns(windows: pd.DataFrame, sensors: list[str]) -> list[str]:
    """All feature columns that belong to the given sensors."""
    return [c for c in windows.columns if c != "window_start" and c.rsplit("_", 1)[0] in sensors]
