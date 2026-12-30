# CephAI-Reliable

A research prototype for quality-aware reliability assessment of lateral
cephalometric landmark predictions using the pretrained CephTrace v4 detector.

**Intended use:** research and review support only. This software is not a clinical diagnostic system and does not replace professional review.

## 1. Project structure

The release is expected to retain this directory layout:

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
│   ├── research/
│   └── tests/
└── cephtrace-research/
    ├── cephtrace/
    ├── models/
    ├── scripts/
    ├── README.md
    ├── LICENSE
    └── pyproject.toml
```

The release excludes the original training and evaluation datasets.
Those datasets are not required to launch the review application.

Do not separate the application directory from its sibling detector directory.
The launcher configures the paths using the actual extracted directory.

## 2. Python environment

The validated release runtime is Python 3.13.18. Use Python 3.13 for the closest match to the recorded model environment.

Create and activate a virtual environment:

```bash
python3.13 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

On Windows, activate the environment with:

```powershell
.venv\Scripts\activate
```

Then install the dependencies:

```powershell
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

The combined requirements include the CephTrace inference dependencies,
Streamlit, the saved scikit-learn model runtime, and BiomedCLIP dependencies
used by the image-type validator.

The root requirements file records the exact package versions from the
validated Python 3.13.18 runtime. The CephTrace subproject retains its original
dependency declarations; those declarations describe its published package
constraints and are not the combined application lock. Install the root
requirements for this integrated application. Do not separately install the
CephTrace package from its pyproject file.


For GPU-enabled PyTorch, install the appropriate PyTorch and torchvision
builds for the target machine before installing the remaining requirements.
The default detector inference configuration uses ONNX Runtime and CPU.

## 3. Model files

The CephTrace model directory must contain the Stage1 model and the Stage0
models required by the predictor.

The application also requires its saved reliability artifacts, including:

- The empirical risk model and its metadata.
- The landmark geometry reference CSV.
- The saved landmark geometry Random Forest pipeline.
- The experimental model metadata.

Keep these files in their original project-relative locations. Do not rename
or move them without updating and validating the application configuration.

The detector model weights are separate from the Python source code. Do not
assume that installing Python dependencies downloads all model files.

## 4. Launch the dashboard

From the release root:

```bash
chmod +x run_app.sh
./run_app.sh
```

The default address is:

```text
http://localhost:8502
```

To change the port:

```bash
PORT=8503 ./run_app.sh
```

To bind to a different interface:

```bash
HOST=127.0.0.1 PORT=8503 ./run_app.sh
```

The launcher sets:

- `CEPHAI_ROOT`
- `CEPHAI_DETECTOR`
- `CEPHAI_MODEL_DIR`

These paths are derived from the location of `run_app.sh`, not hard-coded
Colab paths.

## 5. Google Colab

After extracting the release archive into `/content/CephAI-Reliable-Release`,
run:

```bash
%cd /content/CephAI-Reliable-Release
!chmod +x run_app.sh
!./run_app.sh
```

If dependencies are not installed in the active Colab runtime:

```bash
%cd /content/CephAI-Reliable-Release
!python -m pip install -r requirements.txt
```

Dependency installation can take time, particularly for PyTorch and
OpenCLIP. Avoid reinstalling packages unnecessarily in an already prepared
runtime.

## 6. Regression tests

Install the development test dependency set when preparing to run tests:

```bash
python -m pip install -r requirements-dev.txt
```

Run the regression suite from the application directory:

```bash
cd CephAI-Reliable
python -m pytest -q tests/test_reliability_regression.py
```

The regression tests cover application reliability behavior, detector API
contracts, Stage0 failure handling, and related integration safeguards.

A successful test run does not by itself establish clinical validity or
guarantee compatibility with every hardware and software environment.

## 7. Reliability outputs and interpretation

The application combines several distinct research outputs:

- CephTrace landmark predictions.
- Empirical reliability estimates derived from validation data.
- Image-quality measurements and screening flags.
- Geometry-based warnings.
- An experimental landmark failure-ranking score.

The experimental model produces an uncalibrated ranking signal. Its score
must not be interpreted as a clinical probability.

The displayed risk values are empirical validation frequencies, not clinical
probabilities or diagnostic decisions. Geometry warnings are research
screening indicators, not clinical thresholds.

The detector output retains 25 landmarks. The experimental geometry-based
model scores the 23-landmark evaluation set and excludes Pm and Ba from
experimental scoring only.

## 8. Licensing and attribution

The CephTrace repository describes its source code and model weights under
different licensing terms. Its README identifies the distributed model
weights as CC BY-NC-SA 4.0 and provides a separate source-code license notice.

Retain the original `cephtrace-research/README.md` and `LICENSE` files.
Review the actual license files and model-hosting terms before redistribution,
modification, or any commercial use.

This project also contains research data and derived artifacts. Their
redistribution rights must be checked independently. Do not assume that all
data in the project archive is covered by the CephTrace source-code license.

## 9. Research and safety notice

This is a research prototype. It is intended to support inspection of model
outputs and reliability-related signals.

It is not a medical device, diagnostic decision system, or substitute for
qualified clinical assessment. Predictions and warnings may be incorrect,
incomplete, or unavailable. Users must independently review the source
radiograph and all model outputs.

## 10. Reproducibility notes

- Preserve the original pretrained detector weights.
- Preserve the saved risk and geometry model artifacts.
- Do not retrain or tune the frozen models using the locked test set.
- Record the Python version, dependency versions, and model hashes when
  producing a new evaluation.
- Re-run the regression suite after modifying application or detector code.

## 11. Final project documentation

The `docs/` directory contains:

- `RESEARCH_REPORT.md` — project methodology, evaluation, results, limitations, and conclusion.
- `TECHNICAL_HANDOVER.md` — architecture, setup, launch, regression tests, artifacts, and troubleshooting.
- `RESULTS_SUMMARY.md` — concise locked-test and validation metrics.

Complete the author, institution, supervisor, and submission-date placeholders before formal academic submission. Add the exact bibliographic references required by the institution.

## 12. Web Application (FastAPI + React)

In addition to the original preserved Streamlit prototype (`CephAI-Reliable/app.py`), a modern full-stack web application is available in:

- **Backend (FastAPI):** `CephAI-Reliable/backend/` (port `8000`)
- **Frontend (React + TypeScript + Vite + Tailwind + Recharts):** `CephAI-Reliable/frontend/` (port `5173`)

### Quick Launch (Windows PowerShell)

```powershell
.\start_web_app.ps1
```

Then open:

- Frontend UI: `http://127.0.0.1:5173`
- Backend API: `http://127.0.0.1:8000`
- Interactive OpenAPI Docs: `http://127.0.0.1:8000/docs`

### Additional Documentation

- `docs/WEB_APP_SETUP.md` — architecture, installation, local development, configuration, and troubleshooting.
- `docs/API_REFERENCE.md` — REST API endpoints, security headers, and error contracts.
- `docs/TEST_REPORT.md` — automated regression, backend parity, live probe, and frontend build results.
