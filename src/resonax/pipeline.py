"""End-to-end steps shared by the experiment scripts and notebooks."""
from __future__ import annotations

import copy

import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.utils.class_weight import compute_sample_weight

from .clean import MedianImputer
from .config import SEED
from .evaluate import evaluate
from .features import make_windows
from .labels import label_windows
from .model import Resonax


def build_dataset(raw: pd.DataFrame, failures: pd.DataFrame, window: str = "10min",
                  horizon: str = "2h") -> pd.DataFrame:
    return label_windows(make_windows(raw, window), failures, horizon)


def candidate_models() -> dict:
    return {
        "Majority baseline": DummyClassifier(strategy="most_frequent"),
        "Resonax (ours)": Resonax(l2=0.05, class_weight="balanced"),
        "Decision tree": DecisionTreeClassifier(max_depth=4, class_weight="balanced", random_state=SEED),
        "Random forest": RandomForestClassifier(n_estimators=200, class_weight="balanced", random_state=SEED, n_jobs=-1),
        "Gradient boosting": GradientBoostingClassifier(random_state=SEED),
    }


def _fit(model, X, y, features):
    if isinstance(model, Resonax):
        return model.fit(X, y, feature_names=features)
    if isinstance(model, GradientBoostingClassifier):          # no class_weight option: use sample weights
        return model.fit(X, y, sample_weight=compute_sample_weight("balanced", y))
    return model.fit(X, y)


def _score(model, X) -> np.ndarray:
    score = model.predict_proba(X)
    if np.ndim(score) == 2:  # scikit-learn: column 1 is P(label = 1); one column means one class seen
        score = score[:, 1] if score.shape[1] > 1 else np.zeros(len(X))
    return np.asarray(score, dtype=float)


def _fresh(model):
    return copy.deepcopy(model) if isinstance(model, Resonax) else clone(model)


def calibrate_threshold(model, train: pd.DataFrame, features: list[str], alarms_per_day: float = 1.0,
                        calib_share: float = 0.2) -> float:
    """Pick an alarm threshold without looking at the test period.

    The model is fitted on the earlier part of the training period, scored on the last
    `calib_share` of it, and the threshold is set so that normal windows in that
    calibration part raise about `alarms_per_day` false alarms per day.
    """
    t0, t1 = train["window_start"].min(), train["window_start"].max()
    split = t0 + (t1 - t0) * (1 - calib_share)
    fit_part, cal = train[train.window_start < split], train[train.window_start >= split]
    imp = MedianImputer().fit(fit_part[features])
    m = _fit(_fresh(model), imp.transform(fit_part[features]).to_numpy(), fit_part["label"].to_numpy(), features)
    normal = cal[cal.label == 0]
    s = _score(m, imp.transform(normal[features]).to_numpy())
    days = max((cal.window_start.max() - cal.window_start.min()) / pd.Timedelta("1D"), 1e-9)
    allowed = int(np.floor(alarms_per_day * days))
    if allowed >= len(s):
        return 0.0
    return float(np.sort(s)[::-1][allowed]) + 1e-12            # just above the (allowed+1)-th highest score


def run_models(train: pd.DataFrame, test: pd.DataFrame, features: list[str], failures: pd.DataFrame,
               threshold: float | str = "calibrated", alarms_per_day: float = 1.0,
               models: dict | None = None) -> pd.DataFrame:
    """Fit every model on `train`, evaluate on `test`, return one row per model.

    threshold="calibrated" picks each model's threshold from a false-alarm budget on the
    end of the training period (see calibrate_threshold); a number uses that fixed cut-off.
    """
    imp = MedianImputer().fit(train[features])
    Xtr, Xte = imp.transform(train[features]).to_numpy(), imp.transform(test[features]).to_numpy()
    ytr = train["label"].to_numpy()
    rows = []
    for name, model in (models or candidate_models()).items():
        thr = (calibrate_threshold(model, train, features, alarms_per_day)
               if threshold == "calibrated" else float(threshold))
        fitted = _fit(_fresh(model), Xtr, ytr, features)
        score = _score(fitted, Xte)
        pred = (score >= thr).astype(int)
        rows.append({"model": name, "threshold": thr, **evaluate(test, pred, score, failures)})
    return pd.DataFrame(rows)
