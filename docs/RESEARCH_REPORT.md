# CephAI-Reliable: Research Report

## Quality-Aware Reliability Assessment for Lateral Cephalometric Landmark Predictions

**Project:** CephAI-Reliable  
**Project type:** Research prototype  
**Author:** [Insert author name]  
**Institution:** [Insert institution]  
**Department / Programme:** [Insert department]  
**Supervisor:** [Insert supervisor, if applicable]  
**Date:** [Insert submission date]

---

## Abstract

Automated landmark detection on lateral cephalometric radiographs can produce predictions whose reliability varies across images and anatomical landmarks. A detector confidence value alone may not adequately identify every large localization error. This project presents CephAI-Reliable, a quality-aware reliability assessment framework built around the pretrained CephTrace v4 detector.

The framework retains the pretrained detector and adds complementary review-support signals: empirical validation-based risk estimates, image-quality measurements, geometry-based screening, and an experimental landmark-level failure-ranking model. The detector continues to return 25 canonical landmarks. The experimental geometry-based model operates on a 23-landmark evaluation set, excluding Pm and Ba from experimental scoring only.

The locked test evaluation contains 150 images and 3,450 landmark-level observations across 23 landmarks. In the recorded comparison, the geometry-enhanced model achieved ROC-AUC 0.98406, average precision 0.95141, and Brier score 0.02762. The baseline achieved ROC-AUC 0.90107, average precision 0.67435, and Brier score 0.08065. Paired bootstrap differences favoured the geometry-enhanced model for all three reported metrics. The experimental model score is an uncalibrated ranking signal and is not a probability.

CephAI-Reliable is a research and review-support prototype. Its outputs are not clinical diagnoses, clinical probabilities, or a substitute for qualified professional assessment.

**Keywords:** cephalometric radiograph, landmark detection, reliability assessment, image quality, geometric features, failure ranking, review support.

---

## 1. Introduction

Lateral cephalometric radiographs are used in orthodontic and craniofacial assessment. Landmark localization is an important component of cephalometric analysis, but automated predictions may be affected by image quality, anatomical variation, overlapping structures, and ambiguity in landmark appearance.

A model confidence value is useful but should not automatically be treated as a complete measure of prediction reliability. A prediction may have a high detector confidence and still have a substantial localization error. This motivates a framework that examines additional evidence alongside the detector output.

The objective of CephAI-Reliable is to develop a quality-aware review-support framework around an existing pretrained detector. The project does not propose a newly trained landmark detector. It preserves CephTrace v4 and adds complementary signals intended to help identify predictions that may warrant closer inspection.

### 1.1 Objectives

1. Integrate the pretrained CephTrace v4 detector into a review application.
2. Preserve the detector's canonical 25-landmark output.
3. Present empirical reliability information derived from validation data.
4. calculate image-quality measurements and geometry-based screening indicators.
5. Add an experimental landmark-level model for ranking potential localization failures.
6. Evaluate the experimental ranking model using a held-out test set.
7. Provide a reproducible application package and automated regression tests.

### 1.2 Scope

The work concerns model-output review and reliability-related signals. It does not establish clinical safety, diagnostic performance, or suitability for autonomous clinical use.

---

## 2. System Overview

CephAI-Reliable combines the following components:

1. **Pretrained detector:** CephTrace v4 produces 25 canonical landmark predictions.
2. **Empirical risk component:** presents validation-derived empirical reliability estimates and support information.
3. **Image-quality component:** computes image measurements used by the reliability workflow.
4. **Geometry component:** compares predicted landmark relationships with a training-derived geometry reference and produces screening indicators.
5. **Experimental ranking model:** a saved Random Forest pipeline produces a landmark-level failure-ranking score for the 23-landmark evaluation set.
6. **Streamlit application:** presents predictions, review signals, warnings, overlays, and exportable reports.

### 2.1 Landmark sets

The detector retains the following 25 canonical landmarks:

S, N, Or, Po, ANS, PNS, A, B, Pog, Gn, Me, Go, Ar, Co, U1_tip, U1_root, L1_tip, L1_root, UL, LL, Pm, Ba, Pog_soft, Sn, Prn.

The experimental evaluation uses 23 landmarks and excludes Pm and Ba from experimental scoring only. Their exclusion does not remove them from the detector output.

### 2.2 Reliability outputs are distinct

The application presents different signals for different purposes:

- Detector confidence is the detector's own output.
- Empirical risk values are validation-derived empirical frequencies, subject to the support available for each landmark.
- Geometry warnings indicate deviations from a reference geometry distribution.
- Experimental failure scores rank predictions according to the saved model's learned patterns.

These outputs must not be conflated. In particular, the experimental failure score is uncalibrated and must not be described as a probability.

---

## 3. Data and Evaluation Design

The recorded Aariz dataset preparation comprised:

| Split | Images |
|---|---:|
| Training | 683 after duplicate cleanup |
| Validation | 150 |
| Test | 150 |

The original training count was 700; duplicate cleanup reduced the retained training set to 683. The recorded audit identified 983 unique images, 17 duplicate groups, and 6 cross-split groups. The test evaluation contains 150 Junior and 150 Senior annotation JSON files, with no parsing failures reported in the recorded audit.

The landmark-level test results contain 3,450 observations: 150 images multiplied by 23 evaluated landmarks.

### 3.1 Evaluation target

The experimental failure-ranking evaluation uses a landmark localization error threshold of greater than 50 pixels as its primary binary target. The recorded test prevalence was 510 positive observations out of 3,450, or approximately 14.78%.

The test set was kept separate from model fitting and model selection. The saved experimental model and its feature configuration were frozen before the recorded locked-test evaluation. The locked test results should not be used to tune the model.

### 3.2 Annotation and interpretation

The evaluation uses the available Junior and Senior annotations and the project's recorded expert-reference/error calculations. These annotations are not interchangeable with a prospective clinical reference standard. The measured localization error reflects the project's annotation and evaluation protocol.

---

## 4. Methods

### 4.1 Pretrained landmark detector

CephAI-Reliable uses the pretrained CephTrace v4 inference pipeline. The detector's Stage0 and Stage1 components are retained. The application does not train a replacement detector.

The detector returns 25 landmark predictions. The integration preserves the detector result and adds downstream review information separately.

When Stage0 processing is unavailable or degraded, the detector's degraded status is retained and exposed to the downstream application. The integration does not silently treat missing Stage0 attention maps as successful Stage0 processing.

### 4.2 Empirical reliability component

The empirical risk component uses validation-derived reliability information and support counts. The application distinguishes available evidence from unavailable or limited support.

The configured risk levels use the recorded thresholds:

- HIGH: risk value at least 0.40.
- MEDIUM: risk value at least 0.20 and below 0.40.
- Lower values fall below those configured levels.

These are application thresholds for displaying empirical review signals. They are not clinical thresholds and do not establish an individual patient's probability of error.

### 4.3 Image-quality measurements

The application computes image-quality measurements used by the reliability workflow, including brightness, contrast, blur-related measurement, and image size information.

These measurements are contextual signals. They are not independent proof that an image or landmark prediction is clinically acceptable.

### 4.4 Geometry-based screening

The geometry engine uses a training-derived reference containing 253 landmark-pair relationships. Pairwise distances are normalized by image diagonal and compared with robust reference statistics.

A robust deviation is calculated relative to the reference median and robust scale. The recorded geometry warning rule uses a median deviation threshold of at least 3.0.

Geometry warnings are screening indicators intended to flag unusual predicted spatial relationships. They are not clinical anatomical constraints or diagnostic findings.

### 4.5 Experimental landmark failure-ranking model

The saved experimental model is a Random Forest pipeline with the following recorded configuration:

| Parameter | Value |
|---|---|
| Estimator | Random Forest |
| Trees | 200 |
| Minimum samples per leaf | 3 |
| Maximum features | sqrt |
| Class weighting | balanced |
| Random state | 42 |

The model uses 12 inputs: image/detector measurements, six landmark-level geometry summaries, and landmark identity. The geometry summaries include mean, median, 90th percentile, maximum, and counts above the configured robust-deviation cutoffs.

The model is applied to 23 evaluated landmarks. Pm and Ba remain in the detector output but are excluded from this experimental scoring stage.

The resulting score is an uncalibrated model output used for relative review ranking. It is not a calibrated probability of failure.

---

## 5. Evaluation Metrics

The recorded evaluation reports:

- **ROC-AUC:** discrimination between observations above and below the selected localization-error threshold.
- **Average precision (AP):** precision-recall performance, useful when positive observations are less common than negative observations.
- **Brier score:** mean squared difference between a probability-like prediction and the binary outcome. Its probabilistic interpretation requires appropriately calibrated probability outputs.

Because the experimental model output is uncalibrated, its Brier score should be interpreted cautiously and should not be taken as evidence that the ranking score is a calibrated probability. The metric is reproduced here as recorded in the project's evaluation.

---

## 6. Results

### 6.1 Locked test comparison

The recorded locked-test results are:

| Metric | Baseline | Geometry-enhanced model |
|---|---:|---:|
| ROC-AUC | 0.90107 | 0.98406 |
| Average precision | 0.67435 | 0.95141 |
| Brier score | 0.08065 | 0.02762 |

The paired bootstrap differences recorded for the geometry-enhanced model relative to baseline were:

| Metric difference | Difference | 95% bootstrap interval |
|---|---:|---:|
| ROC-AUC | +0.08299 | [+0.06192, +0.10779] |
| Average precision | +0.27706 | [+0.20787, +0.35871] |
| Brier score | -0.05303 | [-0.06294, -0.04450] |

For ROC-AUC and average precision, larger values indicate better discrimination/ranking. For Brier score, smaller values indicate lower squared prediction error. The recorded paired intervals do not cross zero.

These results support improved test-set ranking performance for the geometry-enhanced experimental model under this dataset and evaluation protocol. They do not prove clinical benefit, generalization to other institutions, or calibrated individual-level probabilities.

### 6.2 Earlier validation results

The recorded out-of-fold validation comparison was:

| Model | ROC-AUC | Average precision | Brier score |
|---|---:|---:|---:|
| Baseline | 0.92420 | 0.68480 | 0.06792 |
| Landmark geometry | 0.98651 | 0.94541 | 0.02379 |
| Combined geometry | 0.98572 | 0.94716 | 0.02226 |

These validation results are reported as historical development results. The locked test results above are the primary held-out evaluation and should not be conflated with validation performance.

### 6.3 Baseline confidence limitation

The recorded baseline audit found a weak negative Pearson correlation between detector confidence and localization error (approximately -0.157). This supports the motivation for investigating additional reliability signals. It does not imply that detector confidence is useless; rather, confidence alone did not fully capture the observed errors in this evaluation.

### 6.4 Interpretation

The geometry-enhanced model showed stronger discrimination and average precision than the baseline in the recorded locked test. Geometry features therefore appear useful for ranking observations that exceeded the project's selected error threshold.

Further evaluation is required to determine whether this performance persists across external datasets, acquisition devices, institutions, and annotation protocols.

---

## 7. Software Validation and Reproducibility

The release package includes:

- Streamlit application and reliability modules.
- CephTrace inference source and seven ONNX model files.
- Saved empirical risk and geometry-based model artifacts.
- Geometry reference CSV.
- Regression tests.
- Dependency files, launcher, README, and SHA-256 manifest.

The recorded software acceptance checks include:

- 21 regression tests passed in the extracted release.
- ZIP CRC validation passed.
- All 34 manifest entries matched their SHA-256 hashes at archive verification.
- All seven ONNX model files were present.
- The risk-model and experimental Random Forest hashes matched the frozen artifacts.
- The extracted Streamlit application returned HTTP 200 in the launch smoke test.

These are software and packaging validation results. They do not establish clinical validity or guarantee operation on every machine.

---

## 8. Limitations

1. **Dataset scope:** the reported evaluation is based on the project's available Aariz dataset and should not be assumed to represent all clinical populations or imaging environments.
2. **External validation:** independent external-dataset validation is still required.
3. **Annotation variability:** landmark error depends on the annotation protocol and reference annotations.
4. **Uncalibrated experimental score:** the Random Forest score is a ranking signal, not an estimated clinical probability.
5. **Geometry assumptions:** geometry deviations can reflect image variation, annotation variation, or detector error; they are not definitive evidence of a failed prediction.
6. **Image-quality limitations:** brightness, contrast, blur, and related measurements do not capture every source of image degradation.
7. **Clinical utility not established:** no prospective clinical workflow study or clinical impact study is claimed.
8. **Software environment:** the recorded dependency pins reproduce the tested environment, but compatibility with all operating systems and hardware is not guaranteed.
9. **Licensing:** CephTrace source code, pretrained weights, and research data may have different redistribution and use terms. These must be reviewed independently.

---

## 9. Ethical and Intended-Use Statement

CephAI-Reliable is a research and review-support prototype. It is not a medical device, diagnostic decision system, or substitute for qualified clinical assessment.

Risk values are empirical validation frequencies, not clinical probabilities or diagnostic decisions. The experimental score is uncalibrated. Geometry and image-quality warnings are screening signals. Predictions and warnings may be incorrect, incomplete, or unavailable. A qualified reviewer must independently assess the source radiograph and all outputs.

The project should not be used to make autonomous patient-care decisions.

---

## 10. Conclusion

This project developed a quality-aware reliability review framework around a pretrained cephalometric landmark detector without training a new detector. It combines detector outputs with empirical reliability information, image-quality measurements, geometry-based screening, and an experimental landmark-level failure-ranking model.

In the recorded locked-test evaluation, the geometry-enhanced model outperformed the baseline on ROC-AUC and average precision, with a lower recorded Brier score. These findings support further research into geometry-aware reliability ranking for cephalometric landmark review.

The results remain limited to the available dataset and evaluation protocol. External validation, calibration assessment, and prospective clinical workflow evaluation are necessary before any clinical-use claims could be considered.

---

## References and project artifacts

- CephTrace v4 source repository and its included README/license notices.
- Project training-derived geometry reference CSV.
- Project empirical risk model JSON.
- Project saved landmark geometry Random Forest pipeline and metadata.
- Project test evaluation and regression test artifacts.

**Note:** Add the exact bibliographic citation for CephTrace and any dataset/annotation publications required by the institution before formal submission. Do not invent citations or licensing permissions.
