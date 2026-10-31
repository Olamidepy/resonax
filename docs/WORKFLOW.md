# Resonax workflow (2 weeks)

## What you need

| Item | Cost | Notes |
| --- | --- | --- |
| Python 3.10 or newer | Free | python.org; tick "Add Python to PATH" when installing on Windows |
| Git | Free | git-scm.com |
| GitHub account | Free | github.com/signup. Choose a professional username; it appears in the paper's code link |
| VS Code (or Jupyter / Colab) | Free | For editing code and running notebooks |
| MetroPT-3 dataset | Free | Manual download from UCI; no API key |

No paid service and no API key is needed. Every library is open source and installed with `pip`. GitHub sign-in from VS Code or Git uses your account through the browser; no token setup is required for normal pushes.

## Day-by-day plan

| Days | Work | Done when |
| --- | --- | --- |
| 1 | Install tools, create the GitHub repo, push this project, run `pytest` | Tests pass on your laptop and the green tick shows on GitHub |
| 1–2 | Download MetroPT-3, check `data/failures.csv` against the paper, run notebook 01 | You can describe each sensor and what happens before each failure |
| 3 | Notebook 02: choose window and horizon, confirm the time split | Window/horizon choice written down with a reason |
| 4–5 | `run_rq1_rq2.py` on real data; notebook 03 | RQ1/RQ2 tables in `results/` |
| 6–8 | `run_rq3.py` at 0%, 10%, 20% corruption | RQ3 table in `results/` |
| 9–10 | Figures; compare Resonax weights with tree feature importance | Final figures in `results/` |
| 11–14 | Write the 4–6 page draft; tag `v0.1`; share with mentor | Draft and repo link sent |

## Git routine after each piece of work

```bash
pytest
git add .
git commit -m "Short description of what changed"
git push
```

## Before publishing

- Fix every random seed (already `random_state=42` in the models).
- Replace `[YOUR NAME]` in `LICENSE`.
- Tag the version that matches the paper: `git tag v0.1 && git push --tags`.
- Optional: connect the repo to Zenodo for a DOI.
