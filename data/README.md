# Data

The dataset is **not** stored in this repository. Download it yourself:

1. Open the MetroPT-3 page on the UCI Machine Learning Repository:
   <https://archive.ics.uci.edu/dataset/791/metropt+3+dataset>
2. Click **Download** and unzip the file.
3. Put the CSV (its name contains `MetroPT`) in `data/raw/`.

`data/raw/` and `data/processed/` are ignored by git.

`failures.csv` lists the failure periods, copied from the failure-report table of the
MetroPT paper (Veloso et al., 2022). **Check each row against the paper before running
experiments.**

Cite both the dataset and the paper, and quote the licence shown on the UCI page.
