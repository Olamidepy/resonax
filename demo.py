"""Resonax demo in plain English.  Run:  python demo.py

1. Learn from the past (Feb - early June 2020): sensor readings + 2 known air leaks.
2. Watch the future it has never seen (June - Sept 2020), 10 minutes at a time.
3. Print every alarm it raises, and why, then check it against the real leak records.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent / "src"))

import numpy as np
import pandas as pd
from resonax import Resonax
from resonax.config import ANALOG, DIGITAL, DATA_PROCESSED
from resonax.clean import MedianImputer
from resonax.features import feature_columns, make_windows
from resonax.load import load_failures, load_metropt

print("Loading the compressor data (about 20 seconds the first time)...")
cache = DATA_PROCESSED / "windows_10min.pkl"
if cache.exists():
    w = pd.read_pickle(cache)
else:
    w = make_windows(load_metropt(), "10min"); DATA_PROCESSED.mkdir(parents=True, exist_ok=True); w.to_pickle(cache)
w = w.reset_index() if "window_start" not in w.columns else w
leaks = load_failures()

# label each 10-minute window: 1 = an air leak is happening, 0 = normal
w["leak"] = 0
for _, r in leaks.iterrows():
    w.loc[(w.window_start >= r.start) & (w.window_start <= r.end), "leak"] = 1

cut = pd.Timestamp("2020-06-02")
past, future = w[w.window_start < cut], w[w.window_start >= cut]
feats = feature_columns(w, ANALOG + DIGITAL)
imp = MedianImputer().fit(past[feats])

print(f"\nSTEP 1  Learning from {past.window_start.min():%d %b} to {past.window_start.max():%d %b %Y}: "
      f"{len(past):,} ten-minute windows, {past.leak.sum()} of them during a leak.")
model = Resonax(class_weight="balanced").fit(imp.transform(past[feats]).to_numpy(), past.leak.to_numpy(), feature_names=feats)

print(f"\nSTEP 2  Watching unseen data from {future.window_start.min():%d %b} to {future.window_start.max():%d %b %Y} ...")
p = model.predict_proba(imp.transform(future[feats]).to_numpy())
alarm = p >= 0.5
X = imp.transform(future[feats]).to_numpy()

# alarms less than 1 hour apart count as one alarm episode
times = future.window_start.to_numpy()[alarm]
idx = np.flatnonzero(alarm)
episodes = []                                   # (first index, last index)
for k, i in enumerate(idx):
    if k and times[k] - times[k - 1] <= np.timedelta64(60, "m"):
        episodes[-1][1] = i
    else:
        episodes.append([i, i])

def real_leak(t0, t1):
    return leaks[(leaks.start <= t1 + pd.Timedelta("10min")) & (leaks.end >= t0)]

print(f"        Resonax raised {len(episodes)} alarms (alarms less than 1 hour apart count as one).\n")
print("STEP 3  Each alarm, checked against the real leak records:\n")
false_count = 0
for i, j in episodes:
    t0, t1 = future.window_start.iloc[i], future.window_start.iloc[j] + pd.Timedelta("10min")
    real = real_leak(t0, t1)
    hours = (t1 - t0) / pd.Timedelta("1h")
    why = ", ".join(n.replace("_", " ") for n, c in model.explain(X[i])[:3] if c > 0)
    if len(real):
        print(f"  REAL LEAK   {t0:%d %b %H:%M}, lasted {hours:.1f} h   reasons: {why}")
    else:
        false_count += 1
        print(f"  false alarm {t0:%d %b %H:%M}, lasted {hours:.1f} h   reasons: {why}")

print("\nRESULT on the leaks it had never seen:")
for _, r in leaks[leaks.start >= cut].iterrows():
    inside = (future.window_start >= r.start) & (future.window_start <= r.end)
    hits = future.window_start[inside.to_numpy() & alarm]
    print(f"  Leak on {r.start:%d %b %H:%M} -> "
          + (f"CAUGHT, first alarm {int((hits.min() - r.start) / pd.Timedelta('1min'))} min after it started" if len(hits) else "MISSED"))
days = (future.window_start.max() - future.window_start.min()).days
print(f"  False alarms: {false_count} in {days} days")
