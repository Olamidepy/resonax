"""The cleaning pipeline used in RQ3: undo the corruption types in corrupt.py."""
from __future__ import annotations

import pandas as pd


def to_numeric_strip_units(df: pd.DataFrame, cols: list[str]) -> pd.DataFrame:
    """'64.2 C' -> 64.2, '1,250' -> 1250; anything unreadable becomes NaN."""
    out = df.copy()
    for c in cols:
        text = out[c].astype(str).str.replace(",", "", regex=False)
        out[c] = pd.to_numeric(text.str.extract(r"(-?\d+\.?\d*)")[0], errors="coerce")
    return out


def drop_duplicate_rows(df: pd.DataFrame) -> pd.DataFrame:
    return df.drop_duplicates().reset_index(drop=True)


def clean_raw(df: pd.DataFrame, cols: list[str]) -> pd.DataFrame:
    """Fixed cleaning pipeline: strip units and convert types, then drop duplicates.
    Missing values are left as NaN and filled later with the training median."""
    return drop_duplicate_rows(to_numeric_strip_units(df, cols))


class MedianImputer:
    """Fill gaps with the training-set median only (no information from the test set)."""

    def fit(self, X: pd.DataFrame) -> "MedianImputer":
        self.medians_ = X.median(numeric_only=True)
        return self

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        return X.fillna(self.medians_).fillna(0.0)
