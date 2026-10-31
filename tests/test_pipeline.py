import numpy as np
import pandas as pd
import pytest

from resonax.clean import clean_raw
from resonax.config import ANALOG, DIGITAL
from resonax.corrupt import add_unit_text, corrupt_raw
from resonax.features import feature_columns, make_windows
from resonax.labels import label_windows
from resonax.pipeline import run_models
from resonax.split import cutoff_between_failures, time_split
from resonax.synthetic import make_synthetic


@pytest.fixture(scope="module")
def synthetic():
    return make_synthetic(days=20)


def test_windows_have_expected_features(synthetic):
    raw, _ = synthetic
    w = make_windows(raw, "10min")
    assert {"Oil_temperature_mean", "Oil_temperature_delta", "COMP_on"} <= set(w.columns)
    assert w["window_start"].is_monotonic_increasing


def test_labels_mark_only_the_warning_horizon(synthetic):
    raw, failures = synthetic
    w = label_windows(make_windows(raw, "10min"), failures, horizon="2h")
    f = failures.iloc[0]
    pos = w[w.failure_id == 0]
    assert pos["window_start"].min() >= f["start"] - pd.Timedelta("2h")
    assert pos["window_start"].max() < f["start"]
    # nothing inside the failure period remains
    assert not ((w.window_start >= f["start"]) & (w.window_start <= f["end"])).any()


def test_time_split_has_no_leakage(synthetic):
    raw, failures = synthetic
    w = label_windows(make_windows(raw, "10min"), failures)
    train, test = time_split(w, cutoff_between_failures(failures, 2))
    assert train["window_start"].max() < test["window_start"].min()
    assert train.label.sum() > 0 and test.label.sum() > 0


def test_corruption_rate_is_close_to_requested(synthetic):
    raw, _ = synthetic
    dirty = add_unit_text(raw, ["Oil_temperature"], rate=0.10, seed=1)
    frac = dirty["Oil_temperature"].map(lambda v: isinstance(v, str)).mean()
    assert 0.08 < frac < 0.12


def test_cleaning_restores_numeric_columns_and_removes_duplicates(synthetic):
    raw, _ = synthetic
    dirty = corrupt_raw(raw, ANALOG, rate=0.1, seed=0)
    clean = clean_raw(dirty, ANALOG)
    assert all(pd.api.types.is_numeric_dtype(clean[c]) for c in ANALOG)
    assert not clean.duplicated().any()


def test_full_pipeline_beats_baseline_on_synthetic(synthetic):
    raw, failures = synthetic
    w = label_windows(make_windows(raw, "10min"), failures)
    train, test = time_split(w, cutoff_between_failures(failures, 2))
    res = run_models(train, test, feature_columns(w, ANALOG + DIGITAL), failures).set_index("model")
    assert res.loc["Resonax (ours)", "recall"] > res.loc["Majority baseline", "recall"]
    assert res.loc["Resonax (ours)", "failures_caught"] >= 1
