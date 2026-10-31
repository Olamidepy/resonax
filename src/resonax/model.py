"""Resonax: an explainable early-warning model.

L2-regularised logistic regression written from scratch in NumPy. It is trained by
Newton's method (fast and exact for a few dozen features) or by plain batch gradient
descent; both minimise the same loss and reach the same weights. Each feature is standardised with statistics from the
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
    alpha : learning rate (gradient descent only)
    l2 : L2 penalty on the weights (not on the intercept). Equivalent to
         scikit-learn's LogisticRegression with C = 1 / (n_samples * l2).
    class_weight : None, or "balanced" to weight each class by n / (2 * n_class),
         so the rare warning windows count as much as the normal ones in total
         (same convention as scikit-learn).
    solver : "newton" (default) or "gd" (batch gradient descent)
    max_iter, tol : stopping rules; training stops when every gradient is below tol
    threshold : probability above which a reading is flagged
    """

    alpha: float = 0.1
    l2: float = 0.05
    class_weight: str | None = None
    solver: str = "newton"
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
        s = self._sample_weights(y)
        if self.solver == "newton":
            b0, w, it = self._fit_newton(Xs, y, s)
        elif self.solver == "gd":
            b0, w, it = self._fit_gd(Xs, y, s)
        else:
            raise ValueError("solver must be 'newton' or 'gd'")
        self.b0_, self.w_, self.n_iter_ = float(b0), w, it
        return self


    def _sample_weights(self, y: np.ndarray) -> np.ndarray:
        if self.class_weight is None:
            return np.ones_like(y)
        if self.class_weight != "balanced":
            raise ValueError("class_weight must be None or 'balanced'")
        n, n_pos = len(y), y.sum()
        if n_pos in (0, n):
            return np.ones_like(y)
        return np.where(y == 1, n / (2 * n_pos), n / (2 * (n - n_pos)))

    def _loss(self, Xs, y, s, b0, w) -> float:
        z = b0 + Xs @ w
        return float(np.mean(s * (np.logaddexp(0.0, z) - y * z))) + 0.5 * self.l2 * float(w @ w)

    def _gradient(self, Xs, y, s, b0, w):
        err = s * (sigmoid(b0 + Xs @ w) - y)
        return err.mean(), Xs.T @ err / len(y) + self.l2 * w

    def _fit_gd(self, Xs, y, s):
        b0, w = 0.0, np.zeros(Xs.shape[1])
        self.history_ = []
        for it in range(self.max_iter):
            g0, gw = self._gradient(Xs, y, s, b0, w)
            if it % 20 == 0:
                self.history_.append((it, self._loss(Xs, y, s, b0, w)))
            if max(abs(g0), float(np.max(np.abs(gw)))) < self.tol:
                break
            b0 -= self.alpha * g0
            w -= self.alpha * gw
        return b0, w, it

    def _fit_newton(self, Xs, y, s):
        """Newton's method with backtracking: theta <- theta - H^-1 g."""
        n, k = Xs.shape
        Xa = np.hstack([np.ones((n, 1)), Xs])                # column 0 = intercept
        theta = np.zeros(k + 1)
        reg = np.full(k + 1, self.l2); reg[0] = 0.0           # intercept not penalised
        self.history_ = []
        loss = self._loss(Xs, y, s, theta[0], theta[1:])
        for it in range(min(self.max_iter, 200)):
            self.history_.append((it, loss))
            p = sigmoid(Xa @ theta)
            g = Xa.T @ (s * (p - y)) / n + reg * theta
            if float(np.max(np.abs(g))) < self.tol:
                break
            H = (Xa * (s * p * (1 - p))[:, None]).T @ Xa / n + np.diag(reg) + 1e-10 * np.eye(k + 1)
            step = np.linalg.solve(H, g)
            t = 1.0
            while t > 1e-8:
                new = theta - t * step
                new_loss = self._loss(Xs, y, s, new[0], new[1:])
                if new_loss <= loss:
                    break
                t *= 0.5
            theta, loss = new, new_loss
        return float(theta[0]), theta[1:], it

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
            "alpha": self.alpha, "l2": self.l2, "class_weight": self.class_weight, "solver": self.solver,
        }
        Path(path).write_text(json.dumps(state, indent=2))

    @classmethod
    def load(cls, path: str | Path) -> "Resonax":
        s = json.loads(Path(path).read_text())
        m = cls(alpha=s["alpha"], l2=s["l2"], class_weight=s.get("class_weight"), solver=s.get("solver", "newton"),
                threshold=s["threshold"], feature_names=s["feature_names"])
        m.mu_, m.sigma_ = np.array(s["mu"]), np.array(s["sigma"])
        m.b0_, m.w_ = float(s["b0"]), np.array(s["w"])
        return m
