"""End-to-end steps shared by the experiment scripts and notebooks."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.tree import DecisionTreeClassifier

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
        "Resonax (ours)": Resonax(l2=0.05, alpha=0.1),
        "Decision tree": DecisionTreeClassifier(max_depth=4, class_weight="balanced", random_state=SEED),
        "Random forest": RandomForestClassifier(n_estimators=200, class_weight="balanced", random_state=SEED, n_jobs=-1),
        "Gradient boosting": GradientBoostingClassifier(random_state=SEED),
    }


def run_models(train: pd.DataFrame, test: pd.DataFrame, features: list[str], failures: pd.DataFrame,
               threshold: float = 0.5, models: dict | None = None) -> pd.DataFrame:
    """Fit every model on `train`, evaluate on `test`, return one row per model."""
    imp = MedianImputer().fit(train[features])
    Xtr, Xte = imp.transform(train[features]).to_numpy(), imp.transform(test[features]).to_numpy()
    ytr = train["label"].to_numpy()
    rows = []
    for name, model in (models or candidate_models()).items():
        if isinstance(model, Resonax):
            model.fit(Xtr, ytr, feature_names=features)
        else:
            model.fit(Xtr, ytr)
        score = model.predict_proba(Xte)
        if np.ndim(score) == 2:  # scikit-learn: column 1 is P(label = 1); one column means one class seen
            score = score[:, 1] if score.shape[1] > 1 else np.zeros(len(Xte))
        pred = (score >= threshold).astype(int)
        rows.append({"model": name, **evaluate(test, pred, score, failures)})
    return pd.DataFrame(rows)
