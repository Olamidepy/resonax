"""Evaluation for rare-failure early warning.

Accuracy is misleading when failures are rare, so models are judged on:
- window-level precision, recall, F1 and PR-AUC (average precision);
- false alarms per day on normal windows;
- event-level results: how many failures got at least one warning inside the
  warning horizon, and how many hours before the failure the first warning came.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, f1_score, precision_score, recall_score


def window_metrics(y_true, y_pred, y_score) -> dict:
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    out = {
        "precision": precision_score(y_true, y_pred, zero_division=0),
        "recall": recall_score(y_true, y_pred, zero_division=0),
        "f1": f1_score(y_true, y_pred, zero_division=0),
        "pr_auc": average_precision_score(y_true, y_score) if y_true.sum() else float("nan"),
    }
    return out


def false_alarms_per_day(windows: pd.DataFrame, y_pred) -> float:
    normal = windows["label"].to_numpy() == 0
    days = (windows["window_start"].max() - windows["window_start"].min()) / pd.Timedelta("1D")
    return float(np.asarray(y_pred)[normal].sum() / max(days, 1e-9))


def event_metrics(windows: pd.DataFrame, y_pred, failures: pd.DataFrame) -> dict:
    """Failures caught (any warning in their pre-failure windows) and mean lead time."""
    pred = np.asarray(y_pred)
    caught, leads = 0, []
    ids = [i for i in windows["failure_id"].unique() if i >= 0]
    for fid in ids:
        rows = windows["failure_id"].to_numpy() == fid
        hits = windows.loc[rows & (pred == 1), "window_start"]
        if len(hits):
            caught += 1
            leads.append((failures.loc[fid, "start"] - hits.min()) / pd.Timedelta("1h"))
    return {"failures_in_test": len(ids), "failures_caught": caught,
            "mean_lead_hours": float(np.mean(leads)) if leads else float("nan")}


def evaluate(windows: pd.DataFrame, y_pred, y_score, failures: pd.DataFrame) -> dict:
    res = window_metrics(windows["label"], y_pred, y_score)
    res["false_alarms_per_day"] = false_alarms_per_day(windows, y_pred)
    res.update(event_metrics(windows, y_pred, failures))
    return res
