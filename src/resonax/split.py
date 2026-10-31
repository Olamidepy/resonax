"""Time-based train/test split.

A random split would put windows from the same failure into both sets, so the
test score would measure memory rather than early warning. Here every test
window comes after every training window.
"""
from __future__ import annotations

import pandas as pd


def time_split(windows: pd.DataFrame, cutoff: str | pd.Timestamp):
    """Windows before `cutoff` train the model; windows from `cutoff` on test it."""
    cutoff = pd.Timestamp(cutoff)
    train = windows[windows["window_start"] < cutoff].reset_index(drop=True)
    test = windows[windows["window_start"] >= cutoff].reset_index(drop=True)
    if train.empty or test.empty:
        raise ValueError(f"Cutoff {cutoff} leaves an empty train or test set.")
    return train, test


def cutoff_between_failures(failures: pd.DataFrame, n_train_failures: int) -> pd.Timestamp:
    """A cutoff halfway between failure `n_train_failures - 1` and the next one,
    so the first `n_train_failures` failures are in training and the rest in test."""
    f = failures.sort_values("start").reset_index(drop=True)
    if not 0 < n_train_failures < len(f):
        raise ValueError("n_train_failures must leave at least one failure on each side.")
    a = f.loc[n_train_failures - 1, "end"]
    b = f.loc[n_train_failures, "start"]
    return a + (b - a) / 2
