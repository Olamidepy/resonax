"""RQ1 and RQ2: compare Resonax with tree models, on all sensors and on cheap sensors only.

Usage:
    python experiments/run_rq1_rq2.py                 # real MetroPT-3 data in data/raw/
    python experiments/run_rq1_rq2.py --synthetic     # pipeline check on synthetic data only
"""
import argparse

from resonax.config import ANALOG, CHEAP, DIGITAL, RESULTS
from resonax.features import feature_columns
from resonax.load import load_failures, load_metropt
from resonax.pipeline import build_dataset, run_models
from resonax.split import cutoff_between_failures, time_split
from resonax.synthetic import make_synthetic

p = argparse.ArgumentParser()
p.add_argument("--synthetic", action="store_true", help="use the synthetic stand-in (no research value)")
p.add_argument("--window", default="10min")
p.add_argument("--horizon", default="2h")
p.add_argument("--train-failures", type=int, default=2, help="how many failures fall in the training period")
args = p.parse_args()

raw, failures = make_synthetic() if args.synthetic else (load_metropt(), load_failures())
data = build_dataset(raw, failures, args.window, args.horizon)
train, test = time_split(data, cutoff_between_failures(failures, args.train_failures))
print(f"Windows: train {len(train)} ({train.label.sum()} pre-failure), test {len(test)} ({test.label.sum()} pre-failure)")

RESULTS.mkdir(exist_ok=True)
tag = "synthetic_" if args.synthetic else ""
for set_name, sensors in [("full", ANALOG + DIGITAL), ("cheap", CHEAP)]:
    feats = feature_columns(data, sensors)
    res = run_models(train, test, feats, failures)
    res.insert(0, "sensor_set", set_name)
    out = RESULTS / f"{tag}rq1_rq2_{set_name}.csv"
    res.to_csv(out, index=False)
    print(f"\n== {set_name} sensors ({len(feats)} features) -> {out.name}")
    print(res.round(3).to_string(index=False))
