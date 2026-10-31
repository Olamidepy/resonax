import numpy as np
from sklearn.linear_model import LogisticRegression

from resonax import Resonax, log_loss_from_scores, sigmoid


def toy(n=300, seed=0):
    rng = np.random.default_rng(seed)
    X = rng.normal(size=(n, 3)) * [1.0, 5.0, 100.0] + [0.0, 10.0, 400.0]
    z = 1.5 * (X[:, 0]) + 0.3 * (X[:, 1] - 10) + rng.normal(0, 1.0, n)
    return X, (z > 0).astype(int)


def test_sigmoid_stays_in_range_without_overflow():
    z = np.array([-1000.0, -50.0, 0.0, 50.0, 1000.0])
    p = sigmoid(z)
    assert np.all((p >= 0) & (p <= 1))
    assert np.isclose(p[2], 0.5)
    assert not np.any(np.isnan(p))


def test_gradient_matches_numerical_gradient():
    X, y = toy(50)
    Xs = (X - X.mean(0)) / X.std(0)
    w = np.array([0.3, -0.2, 0.1]); b0 = 0.05; l2 = 0.05
    loss = lambda b, ww: log_loss_from_scores(y, b + Xs @ ww) + 0.5 * l2 * ww @ ww
    err = sigmoid(b0 + Xs @ w) - y
    analytic = Xs.T @ err / len(y) + l2 * w
    eps = 1e-6
    numeric = np.array([(loss(b0, w + eps * e) - loss(b0, w - eps * e)) / (2 * eps) for e in np.eye(3)])
    assert np.allclose(analytic, numeric, atol=1e-6)


def test_matches_scikit_learn_with_equivalent_penalty():
    X, y = toy()
    m = Resonax(l2=0.05, tol=1e-9).fit(X, y)
    Xs = (X - m.mu_) / m.sigma_
    sk = LogisticRegression(C=1 / (len(y) * 0.05), tol=1e-10, max_iter=10000).fit(Xs, y)
    assert np.allclose(m.w_, sk.coef_[0], atol=1e-3)
    assert np.isclose(m.b0_, sk.intercept_[0], atol=1e-3)


def test_explain_ranks_the_driving_sensor_first():
    X, y = toy()
    m = Resonax().fit(X, y, feature_names=["a", "b", "c"])
    top = m.explain(X[np.argmax(X[:, 0])])[0][0]
    assert top == "a"


def test_save_and_load_round_trip(tmp_path):
    X, y = toy()
    m = Resonax().fit(X, y)
    path = tmp_path / "model.json"
    m.save(path)
    m2 = Resonax.load(path)
    assert np.allclose(m.predict_proba(X), m2.predict_proba(X))


def test_gradient_descent_and_newton_reach_the_same_weights():
    X, y = toy()
    gd = Resonax(solver="gd", l2=0.05, alpha=0.1, tol=1e-9).fit(X, y)
    nt = Resonax(solver="newton", l2=0.05, tol=1e-9).fit(X, y)
    assert np.allclose(gd.w_, nt.w_, atol=1e-5) and np.isclose(gd.b0_, nt.b0_, atol=1e-5)


def test_balanced_class_weight_matches_scikit_learn():
    X, y = toy()
    keep = (y == 0) | (np.arange(len(y)) % 6 == 0)          # make positives rare
    X, y = X[keep], y[keep]
    m = Resonax(l2=0.05, class_weight="balanced", tol=1e-9).fit(X, y)
    Xs = (X - m.mu_) / m.sigma_
    sk = LogisticRegression(C=1 / (len(y) * 0.05), class_weight="balanced", tol=1e-10, max_iter=10000).fit(Xs, y)
    assert np.allclose(m.w_, sk.coef_[0], atol=1e-3)
    assert np.isclose(m.b0_, sk.intercept_[0], atol=1e-3)
