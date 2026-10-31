"""Label each window as pre-failure (1) or normal (0)."""
from __future__ import annotations

import numpy as np
import pandas as pd


def label_windows(windows: pd.DataFrame, failures: pd.DataFrame, horizon: str = "2h",
                  drop_during_failure: bool = True) -> pd.DataFrame:
    """Add a `label` column.

    label = 1 when the window starts within `horizon` before a failure begins,
    i.e. the period in which an early warning is useful. Windows that fall inside a
    failure are dropped by default: a warning raised after the failure has started
    is not an early warning. Each labelled window also records which failure it
    belongs to (`failure_id`, -1 for normal windows), which the event metrics use.
    """
    w = windows.copy()
    t = w["window_start"]
    h = pd.Timedelta(horizon)
    w["label"] = 0
    w["failure_id"] = -1
    during = np.zeros(len(w), dtype=bool)
    for i, f in failures.iterrows():
        pre = (t >= f["start"] - h) & (t < f["start"])
        w.loc[pre, "label"] = 1
        w.loc[pre, "failure_id"] = i
        during |= ((t >= f["start"]) & (t <= f["end"])).to_numpy()
    if drop_during_failure:
        w = w[~during]
    return w.reset_index(drop=True)
