# Resonax

**Explainable early fault warning from equipment sensors.**

Resonax reads a machine's sensor values (temperature, motor current, pressure and others) and estimates the probability that the machine is drifting toward a failure. Each warning also shows which sensors drove it, so a technician can understand it and decide whether to act.

The model is an L2-regularised logistic regression written from scratch in NumPy and trained by gradient descent. Its weights are checked against scikit-learn in the test suite.

> Status: research in progress. No results have been published yet.

## Research questions

1. **Accuracy gap:** on real compressor data, how close does Resonax come to a decision tree, a random forest and gradient boosting at catching failures early?
2. **Cheap sensors:** how much warning ability remains with only temperature, motor current and one pressure signal?
3. **Messy data:** with controlled, simulated data problems (missing values, units stored as text, duplicates), which models degrade fastest, and how much does a simple cleaning pipeline recover?

## Data

[MetroPT-3](https://archive.ics.uci.edu/dataset/791/metropt+3+dataset) (UCI Machine Learning Repository): real readings from the air production unit of a Porto metro train, with documented failures. The data is not included in this repository; see [`data/README.md`](data/README.md).

## Project structure

```text
resonax/
├── data/                 failures.csv (committed); raw/ and processed/ (ignored)
├── notebooks/            01 explore · 02 windows and labels · 03 Resonax vs models
├── src/resonax/
│   ├── model.py          Resonax: logistic regression + L2, NumPy, explain(), save/load
│   ├── load.py           read MetroPT-3 and the failure periods
│   ├── features.py       resample to windows; mean, std, min, max, rate of change
│   ├── labels.py         mark windows inside the warning horizon before each failure
│   ├── split.py          time-based split (no leakage)
│   ├── corrupt.py        simulated data problems for RQ3
│   ├── clean.py          cleaning pipeline and training-median imputation
│   ├── evaluate.py       recall, false alarms/day, precision, F1, PR-AUC, lead time
│   ├── pipeline.py       shared end-to-end steps and the candidate models
│   └── synthetic.py      small synthetic stand-in, for tests only
├── experiments/          run_rq1_rq2.py, run_rq3.py
├── tests/                pytest checks
└── results/              tables and figures for the paper
```

## Quick start

```bash
git clone https://github.com/<your-username>/resonax.git
cd resonax
python -m venv .venv
# Windows: .venv\Scripts\activate      macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
pip install -e .

pytest                                            # all tests should pass
python experiments/run_rq1_rq2.py --synthetic     # pipeline check, no research value
```

After downloading MetroPT-3 into `data/raw/` and checking `data/failures.csv` against the paper:

```bash
python experiments/run_rq1_rq2.py
python experiments/run_rq3.py
```

## Using the model

```python
from resonax import Resonax

model = Resonax(l2=0.05, alpha=0.1).fit(X_train, y_train, feature_names=features)
p = model.predict_proba(X_test)          # warning probability per window
model.explain(X_test[0])                 # which sensors drove this score
model.save("results/resonax_model.json")
```

## Citation

If you use this code, please cite the dataset and its introductory paper:

- Veloso, B., Gama, J., Ribeiro, R. P., and Pereira, P. M. (2023). MetroPT-3 Dataset. UCI Machine Learning Repository. https://doi.org/10.24432/C5VW3R
- Davari, N., Veloso, B., Ribeiro, R. P., Pereira, P. M., and Gama, J. (2021). Predictive maintenance based on anomaly detection using deep learning for air production unit in the railway industry. *2021 IEEE 8th International Conference on Data Science and Advanced Analytics (DSAA)*.

## Licence

MIT. See [LICENSE](LICENSE).
