"""First look: can models detect an air leak while it is happening? Label = window inside a failure period.
Usage: python experiments/detect_during_failure.py full,cheap Resonax,Decision,Random,Gradient 0.5   (last arg: threshold or cal)"""
import sys, numpy as np, pandas as pd
from sklearn.metrics import average_precision_score
from resonax.config import ANALOG, DIGITAL, CHEAP
from resonax.load import load_failures
from resonax.features import feature_columns
from resonax.split import cutoff_between_failures, time_split
from resonax.pipeline import candidate_models, calibrate_threshold, _fit, _fresh, _score
from resonax.clean import MedianImputer
f = load_failures(); w = pd.read_pickle('data/processed/windows_10min.pkl')
ws = w["window_start"] if "window_start" in w else w.index.to_series()
w = w.reset_index() if "window_start" not in w.columns else w
lab = np.zeros(len(w), int); fid = np.full(len(w), -1)
for i, r in f.iterrows():
    m = (w.window_start >= r.start) & (w.window_start <= r.end); lab[m] = 1; fid[m] = i
w["label"], w["failure_id"] = lab, fid
tr, te = time_split(w, cutoff_between_failures(f, 2))
sets = {"full": ANALOG + DIGITAL, "cheap": CHEAP}
for sname in sys.argv[1].split(","):
  feats = feature_columns(w, sets[sname])
  imp = MedianImputer().fit(tr[feats]); Xtr, Xte = imp.transform(tr[feats]).to_numpy(), imp.transform(te[feats]).to_numpy()
  for name, model in candidate_models().items():
    if name.split()[0] not in sys.argv[2].split(","): continue
    thr = calibrate_threshold(model, tr, feats, 1.0) if sys.argv[3] == "cal" else float(sys.argv[3])
    m = _fit(_fresh(model), Xtr, tr.label.to_numpy(), feats); s = _score(m, Xte); pred = s >= thr
    normal = te.label.to_numpy() == 0; days = (te.window_start.max() - te.window_start.min()) / pd.Timedelta("1D")
    delays = []
    for i in sorted(set(te.failure_id) - {-1}):
        rows = (te.failure_id == i).to_numpy() & pred
        delays.append(round((te.window_start[rows].min() - f.loc[i, "start"]) / pd.Timedelta("1min")) if rows.any() else None)
    print(f"{sname:5s} {name:18s} PR-AUC {average_precision_score(te.label, s):.3f} | recall {pred[~normal].mean():.2f} | false alarms/day {pred[normal].sum()/days:.2f} | minutes to detect {delays}", flush=True)
