"""Export the data the Resonax website needs into web/public/data/.

Run: python experiments/export_web_data.py
"""
import glob
import json

import numpy as np
import pandas as pd

from resonax import Resonax
from resonax.clean import MedianImputer
from resonax.config import ANALOG, CHEAP, DATA_PROCESSED, DIGITAL, ROOT
from resonax.features import feature_columns, make_windows
from resonax.load import load_failures, load_metropt

OUT = ROOT / "web" / "public" / "data"
OUT.mkdir(parents=True, exist_ok=True)
CUT = pd.Timestamp("2020-06-02")
SHOW = ["Oil_temperature", "Motor_current", "TP2", "DV_pressure"]
PLAIN = {"TP2": "compressor pressure", "TP3": "panel pressure", "H1": "filter valve pressure",
         "DV_pressure": "air-dryer valve pressure", "Reservoirs": "tank pressure",
         "Oil_temperature": "oil temperature", "Motor_current": "motor current",
         "COMP": "air-intake valve signal", "DV_eletric": "outlet valve signal",
         "Towers": "dryer tower signal", "MPG": "compressor start signal",
         "LPS": "low-pressure warning", "Pressure_switch": "pressure switch",
         "Oil_level": "oil-level warning", "Caudal_impulses": "air-flow pulses"}
STAT = {"mean": "average", "std": "variation", "min": "lowest", "max": "highest", "delta": "change"}


def plain(f):
    s, st = f.rsplit("_", 1)
    return f"{PLAIN.get(s, s)} ({STAT.get(st, st)})"


leaks = load_failures()
cache = DATA_PROCESSED / "windows_10min.pkl"
w = pd.read_pickle(cache) if cache.exists() else make_windows(load_metropt(), "10min")
w = w.reset_index() if "window_start" not in w.columns else w.copy()
w["leak"] = 0
for _, r in leaks.iterrows():
    w.loc[(w.window_start >= r.start) & (w.window_start <= r.end), "leak"] = 1
past, future = w[w.window_start < CUT], w[w.window_start >= CUT].reset_index(drop=True)

reason_list, reason_idx = [], {}
out = {"t0": int(future.window_start.iloc[0].timestamp()), "step": 600,
       "t": [int((t - future.window_start.iloc[0]).total_seconds() // 600) for t in future.window_start],
       "leak": future.leak.astype(int).tolist(),
       "sensors": {s: [None if np.isnan(v) else round(float(v), 3) for v in future[f"{s}_mean"]] for s in SHOW},
       "models": {}}
for name, sensors in [("full", ANALOG + DIGITAL), ("cheap", CHEAP)]:
    feats = feature_columns(w, sensors)
    imp = MedianImputer().fit(past[feats])
    m = Resonax(class_weight="balanced").fit(imp.transform(past[feats]).to_numpy(), past.leak.to_numpy(), feature_names=feats)
    X = imp.transform(future[feats]).to_numpy()
    reasons = []
    for x in X:
        r = " · ".join(plain(n) for n, c in m.explain(x)[:3] if c > 0)
        if r not in reason_idx:
            reason_idx[r] = len(reason_list); reason_list.append(r)
        reasons.append(reason_idx[r])
    wts = sorted(m.weights().items(), key=lambda kv: -abs(kv[1]))[:8]
    out["models"][name] = {"prob": [round(float(v), 4) for v in m.predict_proba(X)], "reason": reasons,
                           "n_features": len(feats), "weights": [[plain(k), round(v, 3)] for k, v in wts]}
out["reasons"] = reason_list
out["leaks"] = [{"start": int(r.start.timestamp()), "end": int(r.end.timestamp()), "test": bool(r.start >= CUT)} for _, r in leaks.iterrows()]
out["train"] = {"windows": int(len(past)), "leak_windows": int(past.leak.sum())}
(OUT / "replay.json").write_text(json.dumps(out, separators=(",", ":")))

d = pd.concat(pd.read_csv(f) for f in glob.glob(str(ROOT / "results" / "detection_lolo_*.csv")))
d = d.drop_duplicates(["sensor_set", "test_leak", "model"], keep="last")
d.to_csv(ROOT / "results" / "detection_all_leaks.csv", index=False)
d = d.replace({np.nan: None})
(OUT / "results.json").write_text(json.dumps(d.to_dict(orient="records"), separators=(",", ":")))
print("replay rows", len(future), "| results rows", len(d), "| reasons", len(reason_list))
print(d.groupby(["sensor_set", "model"]).caught.agg(["sum", "size"]).to_string())
