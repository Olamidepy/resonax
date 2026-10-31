"""Paths and column groups shared by the whole project."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA_RAW = ROOT / "data" / "raw"
DATA_PROCESSED = ROOT / "data" / "processed"
FAILURES_CSV = ROOT / "data" / "failures.csv"
RESULTS = ROOT / "results"

# MetroPT-3 sensor columns (Air Production Unit of a Porto metro train).
ANALOG = ["TP2", "TP3", "H1", "DV_pressure", "Reservoirs", "Oil_temperature", "Motor_current"]
DIGITAL = ["COMP", "DV_eletric", "Towers", "MPG", "LPS", "Pressure_switch", "Oil_level", "Caudal_impulses"]

# "Cheap" sensor set for RQ2: temperature, motor current and one pressure reading,
# the signals that are easiest and cheapest to add to equipment in practice.
CHEAP = ["Oil_temperature", "Motor_current", "TP2"]

SEED = 42
