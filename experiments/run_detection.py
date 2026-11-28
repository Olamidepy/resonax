"""Leak detection, tested on every leak in turn (leave-one-leak-out).

For each of the four recorded air leaks: train on the other three (all data outside a
1-day buffer around the test leak), then test on the 7 days around the test leak.
Label = 10-minute window inside a recorded leak. Threshold 0.5, balanced class weights.

Usage:
    python experiments/run_detection.py --sets full,cheap --models Resonax,Decision,Random,Gradient
"""
import argparse
import time

import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score

from resonax.config import ANALOG, CHEAP, DATA_PROCESSED, DIGITAL, RESULTS
from resonax.clean import MedianImputer
from resonax.features import feature_columns, make_windows
from resonax.load import load_failures, load_metropt
from resonax.pipeline import _fit, _fresh, _score, candidate_models

p = argparse.ArgumentParser()
p.add_argument("--sets", default="full,cheap")
p.add_argument("--models", default="Majority,Resonax,Decision,Random,Gradient")
p.add_argument("--leaks", default="0,1,2,3", help="which leaks to test on (0-3)")
p.add_argument("--threshold", type=float, default=0.5)
args = p.parse_args()

leaks = load_failures()
cache = DATA_PROCESSED / "windows_10min.pkl"
w = pd.read_pickle(cache) if cache.exists() else make_windows(load_metropt(), "10min")
w = w.reset_index() if "window_start" not in w.columns else w.copy()
w["label"] = 0
for _, r in leaks.iterrows():
    w.loc[(w.window_start >= r.start) & (w.window_start <= r.end), "label"] = 1

SETS = {"full": ANALOG + DIGITAL, "cheap": CHEAP}
models = {k: v for k, v in candidate_models().items() if k.split()[0] in args.models.split(",")}
rows = []
for set_name in args.sets.split(","):
    feats = feature_columns(w, SETS[set_name])
    for k, leak in leaks.iterrows():
        if str(k) not in args.leaks.split(","):
            continue
        buf = pd.Timedelta("1D")
        test = w[(w.window_start >= leak.start - pd.Timedelta("3D")) & (w.window_start <= leak.end + pd.Timedelta("3D"))]
        train = w[(w.window_start < leak.start - pd.Timedelta("3D") - buf) | (w.window_start > leak.end + pd.Timedelta("3D") + buf)]
        imp = MedianImputer().fit(train[feats])
        Xtr, Xte = imp.transform(train[feats]).to_numpy(), imp.transform(test[feats]).to_numpy()
        days = (test.window_start.max() - test.window_start.min()) / pd.Timedelta("1D")
        for name, model in models.items():
            t = time.time()
            m = _fit(_fresh(model), Xtr, train.label.to_numpy(), feats)
            s = _score(m, Xte)
            pred = s >= args.threshold
            y = test.label.to_numpy()
            inside = (test.window_start >= leak.start).to_numpy() & (test.window_start <= leak.end).to_numpy()
            hits = test.window_start[inside & pred]
            rows.append({
                "sensor_set": set_name, "test_leak": f"{leak.start:%d %b}", "model": name,
                "pr_auc": average_precision_score(y, s), "chance": y.mean(),
                "caught": bool(len(hits)),
                "minutes_to_detect": (hits.min() - leak.start) / pd.Timedelta("1min") if len(hits) else np.nan,
                "leak_windows_flagged": pred[y == 1].mean(),
                "false_alarm_windows_per_day": pred[y == 0].sum() / days,
                "secs": round(time.time() - t, 1)})
            print(rows[-1], flush=True)

res = pd.DataFrame(rows)
tag = "_".join(args.sets.split(",")) + "_" + "_".join(args.models.split(",")) + ("" if args.leaks == "0,1,2,3" else "_leak" + args.leaks.replace(",", ""))
res.to_csv(RESULTS / f"detection_lolo_{tag}.csv", index=False)
