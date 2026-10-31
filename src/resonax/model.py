"""Resonax: an explainable early-warning model.

L2-regularised logistic regression written from scratch in NumPy and trained by
batch gradient descent. Each feature is standardised with statistics from the
training set only, so the learned weights can be compared directly and read as
"how strongly this sensor pushes a reading towards a warning".
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np


def sigmoid(z: np.ndarray) -> np.ndarray:
    """Numerically stable sigmoid: never overflows for large |z|."""
    z = np.asarray(z, dtype=float)
    out = np.empty_like(z)
    pos = z >= 0
    out[pos] = 1.0 / (1.0 + np.exp(-z[pos]))
    ez = np.exp(z[~pos])
    out[~pos] = ez / (1.0 + ez)
    return out


def log_loss_from_scores(y: np.ndarray, z: np.ndarray) -> float:
    """Mean binary cross-entropy computed from raw scores z (stable form)."""
    y = np.asarray(y, dtype=float)
    return float(np.mean(np.logaddexp(0.0, z) - y * z))


@dataclass
class Resonax:
    """Explainable logistic early-warning model.

    Parameters
    ----------
    alpha : learning rate for gradient descent
    l2 : L2 penalty on the weights (not on the intercept). Equivalent to
         scikit-learn's LogisticRegression with C = 1 / (n_samples * l2).
    max_iter, tol : stopping rules; training stops when every gradient is below tol
    threshold : probability above which a reading is flagged
    """

    alpha: float = 0.1
    l2: float = 0.05
    max_iter: int = 100_000
    tol: float = 1e-7
    threshold: float = 0.5
    feature_names: list[str] = field(default_factory=list)

    # learned state
    mu_: np.ndarray | None = None
    sigma_: np.ndarray | None = None
    b0_: float = 0.0
    w_: np.ndarray | None = None
    n_iter_: int = 0
    history_: list[tuple[int, float]] = field(default_factory=list)

    # ---------------------------------------------------------------- training
    def _standardise(self, X: np.ndarray) -> np.ndarray:
        return (X - self.mu_) / self.sigma_

    def fit(self, X, y, feature_names: list[str] | None = None) -> "Resonax":
        X = np.asarray(X, dtype=float)
        y = np.asarray(y, dtype=float)
        if feature_names is not None:
            self.feature_names = list(feature_names)
        elif not self.feature_names:
            self.feature_names = [f"x{i}" for i in range(X.shape[1])]

        self.mu_ = X.mean(axis=0)
        self.sigma_ = X.std(axis=0, ddof=0)
        self.sigma_[self.sigma_ == 0] = 1.0          # constant columns stay at 0 after scaling
        Xs = self._standardise(X)

        n, k = Xs.shape
        b0, w = 0.0, np.zeros(k)
        self.history_ = []
        for it in range(self.max_iter):
            z = b0 + Xs @ w
            err = sigmoid(z) - y
            g0 = err.mean()
            gw = Xs.T @ err / n + self.l2 * w
            if it % 20 == 0:
                loss = log_loss_from_scores(y, z) + 0.5 * self.l2 * float(w @ w)
                self.history_.append((it, loss))
            if max(abs(g0), float(np.max(np.abs(gw)))) < self.tol:
                break
            b0 -= self.alpha * g0
            w -= self.alpha * gw
        self.b0_, self.w_, self.n_iter_ = float(b0), w, it
        return self

    # -------------------------------------------------------------- prediction
    def decision_function(self, X) -> np.ndarray:
        return self.b0_ + self._standardise(np.asarray(X, dtype=float)) @ self.w_

    def predict_proba(self, X) -> np.ndarray:
        return sigmoid(self.decision_function(X))

    def predict(self, X, threshold: float | None = None) -> np.ndarray:
        t = self.threshold if threshold is None else threshold
        return (self.predict_proba(X) >= t).astype(int)

    # ---------------------------------------------------------- explanation
    def explain(self, x) -> list[tuple[str, float]]:
        """Contribution of each sensor to one reading's score, largest first."""
        xs = self._standardise(np.asarray(x, dtype=float).reshape(1, -1))[0]
        contrib = xs * self.w_
        order = np.argsort(-np.abs(contrib))
        return [(self.feature_names[i], float(contrib[i])) for i in order]

    def weights(self) -> dict[str, float]:
        return dict(zip(self.feature_names, map(float, self.w_)))

    # -------------------------------------------------------------- persistence
    def save(self, path: str | Path) -> None:
        state = {
            "feature_names": self.feature_names, "mu": self.mu_.tolist(), "sigma": self.sigma_.tolist(),
            "b0": self.b0_, "w": self.w_.tolist(), "threshold": self.threshold,
            "alpha": self.alpha, "l2": self.l2,
        }
        Path(path).write_text(json.dumps(state, indent=2))

    @classmethod
    def load(cls, path: str | Path) -> "Resonax":
        s = json.loads(Path(path).read_text())
        m = cls(alpha=s["alpha"], l2=s["l2"], threshold=s["threshold"], feature_names=s["feature_names"])
        m.mu_, m.sigma_ = np.array(s["mu"]), np.array(s["sigma"])
        m.b0_, m.w_ = float(s["b0"]), np.array(s["w"])
        return m
