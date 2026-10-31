# Detection during the leak (first look, 31 Oct 2026)
Label = 10-min window inside a documented air leak. Train: failures 1-2, test: failures 3-4. Threshold 0.5, balanced class weights.

| Sensors | Model | PR-AUC | Leak windows flagged | False alarms/day | Minutes to first alarm (F3, F4) |
|---|---|---|---|---|---|
| full | Resonax | 0.888 | 90% | 1.40 | 0, missed |
| full | Gradient boosting | 0.849 | ~0% | 0.00 | 0, missed |
| full | Random forest | 0.576 | ~0% | 0.00 | 0, missed |
| full | Decision tree | 0.030 | ~0% | 0.42 | 0, missed |
| cheap | Resonax | 0.497 | 99% | 4.56 | 0, 0 |
| cheap | Gradient boosting | 0.541 | 6% | 0.04 | 0, missed |
| cheap | Random forest | 0.341 | 0% | 0.00 | missed, missed |
| cheap | Decision tree | 0.070 | 7% | 0.83 | 0, missed |
Chance PR-AUC = 0.029.
