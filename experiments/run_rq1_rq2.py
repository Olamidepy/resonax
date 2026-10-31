"""RQ1 and RQ2: compare Resonax with tree models, on all sensors and on cheap sensors only.

Usage:
    python experiments/run_rq1_rq2.py                          # real data, horizons 2h, 6h, 12h
    python experiments/run_rq1_rq2.py --horizons 6h --sets cheap
    python experiments/run_rq1_rq2.py --synthetic              # pipeline check only

Each model's alarm threshold is set from a false-alarm budget (default 1 per day) on
the last 20% of the training period, so the test period is never used to tune anything.
"""
import argparse

import pandas as pd

from resonax.config import ANALOG, CHEAP, DATA_PROCESSED, DIGITAL, RESULTS
from resonax.features import feature_columns, make_windows
from resonax.labels import label_windows
from resonax.load import load_failures, load_metropt
from resonax.pipeline import run_models
from resonax.split import cutoff_between_failures, time_split
from resonax.synthetic import make_synthetic

p = argparse.ArgumentParser()
p.add_argument("--synthetic", action="store_true", help="use the synthetic stand-in (no research value)")
p.add_argument("--window", default="10min")
p.add_argument("--horizons", default="2h,6h,12h")
p.add_argument("--sets", default="full,cheap")
p.add_argument("--alarms-per-day", type=float, default=1.0)
p.add_argument("--train-failures", type=int, default=2, help="how many failures fall in the training period")
args = p.parse_args()

tag = "synthetic_" if args.synthetic else ""
if args.synthetic:
    raw, failures = make_synthetic()
    windows = make_windows(raw, args.window)
else:
    failures = load_failures()
    cache = DATA_PROCESSED / f"windows_{args.window}.pkl"
    if cache.exists():
        windows = pd.read_pickle(cache)
    else:
        windows = make_windows(load_metropt(), args.window)
        DATA_PROCESSED.mkdir(parents=True, exist_ok=True)
        windows.to_pickle(cache)

SETS = {"full": ANALOG + DIGITAL, "cheap": CHEAP}
RESULTS.mkdir(exist_ok=True)
for horizon in args.horizons.split(","):
    data = label_windows(windows, failures, horizon)
    train, test = time_split(data, cutoff_between_failures(failures, args.train_failures))
    print(f"\n#### horizon {horizon}: train {len(train)} ({train.label.sum()} pre-failure), "
          f"test {len(test)} ({test.label.sum()} pre-failure)")
    for set_name in args.sets.split(","):
        feats = feature_columns(data, SETS[set_name])
        res = run_models(train, test, feats, failures, alarms_per_day=args.alarms_per_day)
        res.insert(0, "horizon", horizon)
        res.insert(1, "sensor_set", set_name)
        out = RESULTS / f"{tag}rq1_rq2_{set_name}_{horizon}.csv"
        res.to_csv(out, index=False)
        print(f"== {set_name} sensors ({len(feats)} features) -> {out.name}")
        print(res.drop(columns="threshold").round(3).to_string(index=False), flush=True)
