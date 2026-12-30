# CephAI-Reliable — Results Summary

## Evaluation scope

- Dataset: recorded Aariz project evaluation.
- Locked test images: 150.
- Evaluated landmarks per image: 23.
- Test observations: 3,450.
- Positive target: localization error greater than 50 pixels.
- Recorded positive observations: 510 (approximately 14.78%).
- Detector output: 25 canonical landmarks; Pm and Ba excluded only from experimental scoring.

## Locked test comparison

| Metric | Baseline | Geometry-enhanced |
|---|---:|---:|
| ROC-AUC | 0.90107 | 0.98406 |
| Average precision | 0.67435 | 0.95141 |
| Brier score | 0.08065 | 0.02762 |

## Paired bootstrap differences

Differences are geometry-enhanced minus baseline.

| Metric | Difference | 95% interval |
|---|---:|---:|
| ROC-AUC | +0.08299 | [+0.06192, +0.10779] |
| Average precision | +0.27706 | [+0.20787, +0.35871] |
| Brier score | -0.05303 | [-0.06294, -0.04450] |

The recorded intervals do not cross zero. Higher ROC-AUC and average precision indicate improved ranking/discrimination. Lower Brier score indicates lower squared prediction error, but a Brier score does not establish calibration by itself.

## Earlier out-of-fold validation comparison

| Model | ROC-AUC | Average precision | Brier score |
|---|---:|---:|---:|
| Baseline | 0.92420 | 0.68480 | 0.06792 |
| Landmark geometry | 0.98651 | 0.94541 | 0.02379 |
| Combined geometry | 0.98572 | 0.94716 | 0.02226 |

These are validation results, not locked-test results.

## Interpretation

The geometry-enhanced model showed stronger discrimination and average precision than the baseline in the recorded locked test. This supports the use of geometry-derived features for ranking potential large localization errors in this dataset and evaluation protocol.

The experimental model's output is an **uncalibrated ranking score**, not a probability. The reported metrics do not establish clinical utility, safety, or external generalization.

## Important limitations

- Evaluation is limited to the available dataset and annotation protocol.
- Independent external validation is still required.
- No prospective clinical impact study is claimed.
- Geometry warnings are screening signals, not clinical anatomical thresholds.
- Empirical risk values are validation frequencies, not clinical probabilities.
- The prototype must not be used as an autonomous diagnostic system.

## Software validation

Recorded extracted-release checks:

- 21 regression tests passed.
- ZIP CRC check passed.
- All seven ONNX files were present.
- 34 original manifest hashes matched during archive verification.
- Frozen risk and experimental model hashes matched.
- Extracted Streamlit app returned HTTP 200 during launch smoke testing.

Software validation is not clinical validation.
