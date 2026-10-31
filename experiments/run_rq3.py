"""RQ3: how each model copes with messy data, with and without the cleaning pipeline.

The raw sensor data is corrupted at 0%, 10% and 20% (missing values, values stored
as text with units, duplicate rows). All corruption is simulated and is reported as such.

Usage:
    python experiments/run_rq3.py [--synthetic]
"""
import argparse

import pandas as pd

from resonax.clean import clean_raw
from resonax.config import ANALOG, DIGITAL, RESULTS
from resonax.corrupt import corrupt_raw
from resonax.features import feature_columns
from resonax.load import load_failures, load_metropt
from resonax.pipeline import build_dataset, run_models
from resonax.split import cutoff_between_failures, time_split
from resonax.synthetic import make_synthetic

p = argparse.ArgumentParser()
p.add_argument("--synthetic", action="store_true")
p.add_argument("--rates", default="0,0.1,0.2")
p.add_argument("--train-failures", type=int, default=2)
args = p.parse_args()

raw, failures = make_synthetic() if args.synthetic else (load_metropt(), load_failures())
cutoff = cutoff_between_failures(failures, args.train_failures)
rows = []
for rate in [float(r) for r in args.rates.split(",")]:
    dirty = corrupt_raw(raw, ANALOG, rate, seed=42)
    for cleaned in (False, True):
        if cleaned:
            df = clean_raw(dirty, ANALOG)
        else:
            # No cleaning: unreadable text simply becomes missing, duplicates stay.
            df = dirty.copy()
            for c in ANALOG:
                df[c] = pd.to_numeric(df[c], errors="coerce")
        data = build_dataset(df, failures)
        train, test = time_split(data, cutoff)
        res = run_models(train, test, feature_columns(data, ANALOG + DIGITAL), failures)
        res.insert(0, "cleaned", cleaned)
        res.insert(0, "corruption_rate", rate)
        rows.append(res)
        print(f"rate={rate:.0%} cleaned={cleaned}: done")

out = pd.concat(rows, ignore_index=True)
RESULTS.mkdir(exist_ok=True)
name = ("synthetic_" if args.synthetic else "") + "rq3_messy_data.csv"
out.to_csv(RESULTS / name, index=False)
print(out[["corruption_rate", "cleaned", "model", "recall", "false_alarms_per_day", "pr_auc"]].round(3).to_string(index=False))
