"""Resonax live replay.

Run in the terminal (inside the Resonax folder, venv on):
    streamlit run app.py

How it works
1. Learn: Resonax is trained on Feb - 1 Jun 2020, where two air leaks are on record.
2. Replay: the rest of the recording (2 Jun - 1 Sep 2020) is played back 10 minutes
   at a time, as if the readings were arriving live from the train.
3. Each 10-minute block gets a leak probability. At 50% or more Resonax raises an
   alarm and says which sensors pushed it there.
4. The red bands are the real leaks from the repair records, so you can see
   whether the alarm was right and how fast it came.
"""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "src"))

import altair as alt
import numpy as np
import pandas as pd
import streamlit as st

from resonax import Resonax
from resonax.clean import MedianImputer
from resonax.config import ANALOG, DATA_PROCESSED, DIGITAL
from resonax.features import feature_columns, make_windows
from resonax.load import load_failures, load_metropt

st.set_page_config(page_title="Resonax live replay", page_icon="🚆", layout="wide")

CUT = pd.Timestamp("2020-06-02")      # learn before this date, replay after it
THRESHOLD = 0.5
SENSORS = {                            # sensors shown on screen, in plain words
    "Oil_temperature": "Oil temperature (°C)",
    "Motor_current": "Motor current (A)",
    "TP2": "Compressor pressure (bar)",
    "DV_pressure": "Air-dryer valve pressure (bar)",
}
PLAIN = {"TP2": "compressor pressure", "TP3": "panel pressure", "H1": "filter valve pressure",
         "DV_pressure": "air-dryer valve pressure", "Reservoirs": "tank pressure",
         "Oil_temperature": "oil temperature", "Motor_current": "motor current",
         "COMP": "air-intake valve signal", "DV_eletric": "outlet valve signal",
         "Towers": "dryer tower signal", "MPG": "compressor start signal",
         "LPS": "low-pressure warning", "Pressure_switch": "pressure switch",
         "Oil_level": "oil-level warning", "Caudal_impulses": "air-flow pulses"}
STAT = {"mean": "average", "std": "variation", "min": "lowest", "max": "highest", "delta": "change"}


def plain(feature: str) -> str:
    sensor, stat = feature.rsplit("_", 1)
    return f"{PLAIN.get(sensor, sensor)} ({STAT.get(stat, stat)})"


@st.cache_data(show_spinner="Preparing the MetroPT-3 data and training Resonax (about 30 s the first time)...")
def prepare():
    leaks = load_failures()
    wfile, mfile = DATA_PROCESSED / "windows_10min.pkl", DATA_PROCESSED / "minute_means.pkl"
    if wfile.exists() and mfile.exists():
        windows, minute = pd.read_pickle(wfile), pd.read_pickle(mfile)
    else:
        raw = load_metropt()
        windows = make_windows(raw, "10min")
        minute = raw.set_index("timestamp")[ANALOG].resample("1min").mean()
        DATA_PROCESSED.mkdir(parents=True, exist_ok=True)
        windows.to_pickle(wfile)
        minute.to_pickle(mfile)
    w = windows.reset_index() if "window_start" not in windows.columns else windows.copy()

    # 1 = this 10-minute block lies inside a recorded leak
    w["leak"] = 0
    for _, r in leaks.iterrows():
        w.loc[(w.window_start >= r.start) & (w.window_start <= r.end), "leak"] = 1

    past, future = w[w.window_start < CUT], w[w.window_start >= CUT].reset_index(drop=True)
    feats = feature_columns(w, ANALOG + DIGITAL)
    imp = MedianImputer().fit(past[feats])
    model = Resonax(class_weight="balanced").fit(imp.transform(past[feats]).to_numpy(),
                                                 past.leak.to_numpy(), feature_names=feats)
    X = imp.transform(future[feats]).to_numpy()
    prob = model.predict_proba(X)
    reasons = [", ".join(plain(n) for n, c in model.explain(x)[:3] if c > 0) for x in X]
    replay = pd.DataFrame({"time": future.window_start, "prob": prob, "leak": future.leak, "reasons": reasons})
    replay["alarm"] = replay.prob >= THRESHOLD

    # alarms less than 1 hour apart count as one alarm episode
    episodes, last = [], None
    for i in np.flatnonzero(replay.alarm.to_numpy()):
        t = replay.time.iloc[i]
        if last is not None and t - last <= pd.Timedelta("1h"):
            episodes[-1]["end"] = t
        else:
            episodes.append({"start": t, "end": t, "reasons": replay.reasons.iloc[i]})
        last = t
    for e in episodes:
        e["end"] += pd.Timedelta("10min")
        real = leaks[(leaks.start <= e["end"]) & (leaks.end >= e["start"])]
        e["verdict"] = "REAL LEAK" if len(real) else "false alarm"
    return replay, minute, leaks, pd.DataFrame(episodes), len(past), int(past.leak.sum())


replay, minute, leaks, episodes, n_past, n_past_leak = prepare()
test_leaks = leaks[leaks.start >= CUT].reset_index(drop=True)

# ------------------------------------------------------------------ controls
ss = st.session_state
ss.setdefault("pos", 0)
ss.setdefault("playing", False)

with st.sidebar:
    st.header("Replay controls")
    c1, c2 = st.columns(2)
    if c1.button("▶ Play" if not ss.playing else "⏸ Pause", width="stretch"):
        ss.playing = not ss.playing
    if c2.button("⏮ Restart", width="stretch"):
        ss.pos, ss.playing = 0, False
    speed = st.slider("Speed (hours of data per step)", 1, 24, 2)
    st.caption("Each step moves the clock forward and redraws the screen about twice a second.")
    st.divider()
    st.subheader("Jump to")
    jumps = {f"Leak {r.start:%d %b %H:%M}": r.start for _, r in test_leaks.iterrows()}
    jumps["Alarm burst 22 Jun (no leak on record)"] = pd.Timestamp("2020-06-22 16:00")
    target = st.selectbox("Event", list(jumps), label_visibility="collapsed")
    if st.button("Go (starts 3 hours before)", width="stretch"):
        t = jumps[target] - pd.Timedelta("3h")
        ss.pos, ss.playing = int(replay.time.searchsorted(t)), False
    st.divider()
    st.caption(f"Resonax learned from {n_past:,} ten-minute blocks (Feb - 1 Jun 2020), "
               f"{n_past_leak} of them during the two leaks on record. Everything replayed here is data it never saw.")

pos = min(ss.pos, len(replay) - 1)
now = replay.time.iloc[pos]
row = replay.iloc[pos]

# ------------------------------------------------------------------ header
st.title("Resonax live replay")
st.caption("MetroPT-3: the air compressor of a Porto metro train, replayed as if live. "
           "Resonax checks every 10-minute block for an air leak.")

in_leak = bool(((test_leaks.start <= now) & (test_leaks.end >= now)).any())
m1, m2, m3, m4 = st.columns(4)
m1.metric("Replay clock", f"{now:%d %b %Y  %H:%M}")
m2.metric("Leak probability", f"{row.prob:.0%}")
m3.metric("Real leak right now?", "YES" if in_leak else "no")
seen = episodes[episodes.start <= now] if len(episodes) else episodes
m4.metric("Alarms so far", f"{len(seen)}", help="Alarms less than 1 hour apart count as one.")

if row.alarm:
    st.error(f"🚨 ALARM: Resonax thinks air is leaking.  Main reasons: {row.reasons}")
else:
    st.success("✅ Normal: no leak detected in this 10-minute block.")

# ------------------------------------------------------------------ charts
def leak_bands(t0, t1):
    b = leaks[(leaks.end >= t0) & (leaks.start <= t1)].copy()
    b["start"], b["end"] = b.start.clip(lower=t0), b.end.clip(upper=t1)
    return alt.Chart(b).mark_rect(color="red", opacity=0.15).encode(x="start:T", x2="end:T")

t0 = now - pd.Timedelta("24h")
hist = replay[(replay.time > t0) & (replay.time <= now)]
prob_line = alt.Chart(hist).mark_line(color="black").encode(
    x=alt.X("time:T", title=None, scale=alt.Scale(domain=[t0, now])),
    y=alt.Y("prob:Q", title="Leak probability", scale=alt.Scale(domain=[0, 1])))
rule = alt.Chart(pd.DataFrame({"y": [THRESHOLD]})).mark_rule(strokeDash=[4, 4], color="grey").encode(y="y:Q")
st.subheader("Leak probability, last 24 hours")
st.altair_chart(leak_bands(t0, now) + prob_line + rule, width="stretch")
st.caption("Black line = Resonax's leak probability. Dashed line = alarm level (50%). Red band = a real leak on record.")

st.subheader("Sensors, last 12 hours")
s0 = now - pd.Timedelta("12h")
cols = st.columns(len(SENSORS))
for col, (name, label) in zip(cols, SENSORS.items()):
    seg = minute.loc[s0:now, name].reset_index()
    seg.columns = ["time", "value"]
    line = alt.Chart(seg).mark_line(color="black", strokeWidth=1).encode(
        x=alt.X("time:T", title=None, axis=alt.Axis(format="%H:%M"), scale=alt.Scale(domain=[s0, now])),
        y=alt.Y("value:Q", title=None, scale=alt.Scale(zero=False)))
    col.markdown(f"**{label}**")
    col.altair_chart(leak_bands(s0, now) + line, width="stretch")

# ------------------------------------------------------------------ alarm log and scorecard
left, right = st.columns([3, 2])
with left:
    st.subheader("Alarm log")
    if len(seen):
        log = seen.sort_values("start", ascending=False).copy()
        log["start"] = log.start.dt.strftime("%d %b %H:%M")
        log["lasted (h)"] = ((log.pop("end") - seen.sort_values("start", ascending=False).start)
                             / pd.Timedelta("1h")).round(1).to_numpy()
        st.dataframe(log[["start", "lasted (h)", "verdict", "reasons"]], hide_index=True, width="stretch")
    else:
        st.write("No alarms yet.")
with right:
    st.subheader("Scorecard so far")
    for _, r in test_leaks.iterrows():
        if r.start > now:
            st.write(f"Leak {r.start:%d %b %H:%M}: not reached yet")
            continue
        hits = replay[(replay.time >= r.start) & (replay.time <= min(r.end, now)) & replay.alarm]
        if len(hits):
            mins = int((hits.time.min() - r.start) / pd.Timedelta("1min"))
            st.write(f"Leak {r.start:%d %b %H:%M}: **caught**, {mins} min after it started")
        else:
            st.write(f"Leak {r.start:%d %b %H:%M}: **not caught**" + ("" if r.end < now else " (so far)"))
    st.write(f"False alarms: **{int((seen.verdict == 'false alarm').sum()) if len(seen) else 0}**")

# ------------------------------------------------------------------ play loop
if ss.playing:
    if pos >= len(replay) - 1:
        ss.playing = False
    else:
        time.sleep(0.4)
        ss.pos = pos + speed * 6          # 6 ten-minute blocks per hour
        st.rerun()
