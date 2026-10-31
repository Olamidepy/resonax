"""Loading MetroPT-3 and the failure periods."""
from __future__ import annotations

from pathlib import Path

import pandas as pd

from .config import ANALOG, DATA_RAW, DIGITAL, FAILURES_CSV


def find_raw_csv(folder: Path = DATA_RAW) -> Path:
    """Return the MetroPT-3 CSV inside data/raw (the file name contains 'MetroPT')."""
    candidates = sorted(p for p in Path(folder).glob("*.csv") if "metropt" in p.name.lower())
    if not candidates:
        raise FileNotFoundError(
            f"No MetroPT CSV found in {folder}. Download the dataset from "
            "https://archive.ics.uci.edu/dataset/791/metropt+3+dataset and unzip it into data/raw/."
        )
    return candidates[0]


def load_metropt(path: str | Path | None = None, nrows: int | None = None) -> pd.DataFrame:
    """Read the raw CSV, parse timestamps and keep the sensor columns, sorted by time."""
    path = Path(path) if path else find_raw_csv()
    df = pd.read_csv(path, nrows=nrows)
    df = df.drop(columns=[c for c in df.columns if c.lower().startswith("unnamed")], errors="ignore")
    df["timestamp"] = pd.to_datetime(df["timestamp"])
    keep = ["timestamp"] + [c for c in ANALOG + DIGITAL if c in df.columns]
    return df[keep].sort_values("timestamp").reset_index(drop=True)


def load_failures(path: str | Path = FAILURES_CSV) -> pd.DataFrame:
    """Failure periods (start, end, type). Lines starting with '#' are comments."""
    f = pd.read_csv(path, comment="#")
    f["start"] = pd.to_datetime(f["start"])
    f["end"] = pd.to_datetime(f["end"])
    return f.sort_values("start").reset_index(drop=True)
