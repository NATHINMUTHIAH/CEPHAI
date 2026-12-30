# CephAI-Reliable — Technical Handover

## 1. Release overview

CephAI-Reliable is a Streamlit research prototype for quality-aware reliability assessment of lateral cephalometric landmark predictions. It uses the pretrained CephTrace v4 detector and adds review-support signals.

The release is a self-contained application package, excluding original training and evaluation datasets.

## 2. Release directory layout

```text
CephAI-Reliable-Release/
├── README.md
├── requirements.txt
├── requirements-dev.txt
├── run_app.sh
├── SHA256SUMS.txt
├── docs/
│   ├── RESEARCH_REPORT.md
│   ├── TECHNICAL_HANDOVER.md
│   └── RESULTS_SUMMARY.md
├── CephAI-Reliable/
│   ├── app.py
│   ├── reliability/
│   │   ├── risk_model.json
│   │   ├── geometry_engine.py
│   │   ├── image_integrity.py
│   │   ├── image_quality.py
│   │   ├── image_type_validator.py
│   │   └── uncertainty.py
│   ├── research/
│   │   ├── phase1_cell14_geometry_audit/
│   │   │   └── training_geometry_reference.csv
│   │   └── visual_failure_review/cell98/
│   │       ├── landmark_geometry_rf.joblib
│   │       └── model_metadata.json
│   └── tests/
│       └── test_reliability_regression.py
└── cephtrace-research/
    ├── cephtrace/
    ├── models/
    │   ├── stage0/
    │   └── stage1/
    ├── scripts/run_inference.py
    ├── README.md
    ├── LICENSE
    ├── pyproject.toml
    └── requirements.txt
```

Keep the application and detector as sibling directories. The launcher derives paths from its own location.

## 3. Requirements

The validated release environment was Python 3.13.18. The root `requirements.txt` pins the integrated runtime dependencies. The detector's own requirements file is retained for provenance; do not separately install the detector package from its `pyproject.toml` when preparing the integrated application environment.

Create an environment:

```bash
python3.13 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

For regression tests:

```bash
python -m pip install -r requirements-dev.txt
```

The image-type validator uses BiomedCLIP through OpenCLIP. Its model assets may need to be downloaded on first use, so first-run operation may require network access and a suitable model cache.

The pinned package set reflects the recorded tested environment. It is not a guarantee that every platform, GPU, or package index will support identical installation behaviour.

## 4. Launch

From the release root:

```bash
chmod +x run_app.sh
./run_app.sh
```

Default port: `8502`.

Alternative port:

```bash
PORT=8503 ./run_app.sh
```

Local-only binding:

```bash
HOST=127.0.0.1 PORT=8503 ./run_app.sh
```

The launcher sets:

- `CEPHAI_ROOT`
- `CEPHAI_DETECTOR`
- `CEPHAI_MODEL_DIR`

These paths are derived from the release location.

## 5. Google Colab usage

Upload and extract the release ZIP, then change to the extracted release root:

```python
%cd /content/CephAI-Reliable-Release
!python -m pip install -r requirements.txt
!chmod +x run_app.sh
!./run_app.sh
```

Avoid reinstalling the pinned packages if the active runtime is already prepared and validated.

## 6. Regression tests

From the release root:

```bash
cd CephAI-Reliable
python -m pytest -q tests/test_reliability_regression.py
```

The recorded extracted-release acceptance run passed 21 tests.

Run tests after changes to the application, reliability modules, or detector integration. Re-run the packaging and hash verification steps after modifying release contents.

## 7. Model artifacts

Important frozen artifacts:

| Artifact | Purpose |
|---|---|
| `reliability/risk_model.json` | Empirical reliability/risk data |
| `training_geometry_reference.csv` | Training-derived geometry reference |
| `landmark_geometry_rf.joblib` | Experimental geometry-enhanced ranking pipeline |
| `model_metadata.json` | Experimental model metadata |
| Seven ONNX files | CephTrace inference models |

Recorded SHA-256 hashes:

```text
risk_model.json
d16b6b11ca0db617dfa555e46bdb4cd0359273e818ab89d2475b34882ae6a40c

landmark_geometry_rf.joblib
3c580fd7bb4070645d5729d093348430999dac881050097dab6db7c3cd5b35a7
```

Do not replace or retrain these artifacts without a separately documented experiment, validation protocol, and regression gate. Do not tune against the locked test set.

## 8. Detector behaviour

The detector produces 25 canonical landmarks. The experimental scoring pipeline uses 23 landmarks, excluding Pm and Ba from that scoring step only.

Stage0 may report degraded status if required processing is unavailable. The application should preserve and communicate that status. A degraded result must not be represented as a fully successful Stage0 run.

## 9. Interpretation of outputs

- Detector confidence is not a guarantee of localization accuracy.
- Empirical risk values are validation-derived frequencies, not clinical probabilities.
- Support status indicates the amount/availability of evidence for a displayed estimate.
- Geometry warnings are screening indicators.
- Experimental failure scores are uncalibrated ranking signals, not probabilities.

The application is for research and review support only.

## 10. Troubleshooting

### Streamlit does not start

1. Confirm the shell is at the release root.
2. Confirm the environment is activated.
3. Check that `requirements.txt` was installed.
4. Confirm port 8502 is free or choose another port.
5. Inspect the Streamlit terminal output.

### Detector script or models cannot be found

Do not move the `CephAI-Reliable` or `cephtrace-research` directories independently. Launch using the root `run_app.sh` script so it configures the environment paths.

### Model files are missing

Verify that the archive extracted completely. Compare the files with `SHA256SUMS.txt`. The seven ONNX files must remain in their original Stage0/Stage1 subdirectories.

### Image-type validator first-run issue

The BiomedCLIP model may need to be downloaded and cached. Check network access and the OpenCLIP model-loading message.

### Regression tests fail

Run tests from the application directory and verify that the root and detector paths are available. Do not silence failures by weakening assertions without understanding the underlying defect.

## 11. Licensing and redistribution

The CephTrace repository includes separate source-code and model-weight licensing information. Its README identifies the model weights as CC BY-NC-SA 4.0. Preserve the original notices and independently review the actual license terms before redistribution or any commercial use.

The rights for the dataset, annotations, derived artifacts, and any third-party dependencies must also be checked independently.

## 12. Handover checklist

- [ ] Confirm author, institution, supervisor, and submission details.
- [ ] Review CephTrace and dataset licensing terms.
- [ ] Preserve the original model artifacts and their hashes.
- [ ] Extract the archive without changing the directory structure.
- [ ] Install the pinned runtime dependencies.
- [ ] Run the regression suite.
- [ ] Launch the Streamlit application.
- [ ] Independently review the research report and results.
- [ ] Do not present experimental scores as clinical probabilities.
