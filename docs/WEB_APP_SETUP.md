# CephAI-Reliable Web Application — Setup & Development Guide

> **Intended use:** Review-support tool only. Risk values are empirical validation frequencies, not clinical probabilities or diagnostic decisions.

## Architecture

```mermaid
flowchart LR
    U[Browser<br/>React + TS + Vite :5173] -->|REST /api/*| B[FastAPI Adapter<br/>uvicorn :8000]
    B --> I[Image Integrity]
    B --> T[BiomedCLIP<br/>Image-Type Gate]
    B --> D[CephTrace v4<br/>Stage 0 + Stage 1 ONNX]
    B --> Q[Image Quality<br/>OpenCV]
    B --> G[Geometry Engine<br/>253 Reference Pairs]
    B --> R[Empirical Risk JSON<br/>+ Cell98 RF SHA-256]
    B -.-> S[(Ephemeral Memory<br/>TTL Purge, No Disk Store)]
```

The original Streamlit prototype (`CephAI-Reliable/app.py`) remains completely intact as a reference implementation.

## Directory Structure

```text
CephAI-Reliable-Release_20261226_Documentation_v2/
├── start_web_app.ps1                # One-command Windows launcher
├── start_web_app.sh                 # Cross-platform launcher
├── requirements.txt                 # Validated Python lock (+ transformers==5.24.1)
├── requirements-dev.txt             # pytest==9.2.0
├── docs/
│   ├── WEB_APP_SETUP.md
│   ├── API_REFERENCE.md
│   ├── TEST_REPORT.md
│   ├── RESEARCH_REPORT.md
│   ├── RESULTS_SUMMARY.md
│   └── TECHNICAL_HANDOVER.md
├── cephtrace-research/              # Preserved CephTrace v4 + 7 ONNX models
└── CephAI-Reliable/
    ├── app.py                       # Original Streamlit reference app (untouched)
    ├── reliability/                 # Validated ML modules (untouched)
    ├── research/                    # Reference CSV, RF joblib, metadata (untouched)
    ├── tests/                       # 21 original regression tests (untouched)
    ├── backend/                     # FastAPI REST adapter
    │   ├── main.py
    │   ├── config/settings.py
    │   ├── schemas/analysis.py
    │   ├── services/pipeline.py
    │   ├── services/store.py
    │   ├── api/routes.py
    │   ├── tests/test_api.py
    │   ├── requirements-backend.txt
    │   └── .env.example
    └── frontend/                    # React + TypeScript + Vite + Tailwind + Recharts
        ├── package.json
        ├── vite.config.ts
        └── src/
```

## Prerequisites
- Python **3.13.18** (Conda environment `cephai-reliable` recommended)
- Node.js **18+** (verified with `v26.3.0`, npm `11.16.0`)
- Existing `cephtrace-research/models/` ONNX weights

## Installation

### 1. Backend environment
```powershell
conda activate cephai-reliable
python -m pip install -r requirements.txt
python -m pip install -c requirements.txt -r CephAI-Reliable\backend\requirements-backend.txt
python -m pip install -c requirements.txt -r requirements-dev.txt
```

### 2. Frontend dependencies
```powershell
cd CephAI-Reliable\frontend
npm install
```

## One-Command Startup (Windows)
From the release root:
```powershell
.\start_web_app.ps1
```
- Frontend UI: **http://127.0.0.1:5173**
- Backend API: **http://127.0.0.1:8000**
- OpenAPI Docs: **http://127.0.0.1:8000/docs**

### Manual Startup (Two Terminals)
Terminal 1 — FastAPI backend:
```powershell
conda activate cephai-reliable
cd CephAI-Reliable
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Terminal 2 — React/Vite frontend:
```powershell
cd CephAI-Reliable\frontend
npm run dev -- --host 127.0.0.1 --port 5173
```

### Production Frontend Build
```powershell
cd CephAI-Reliable\frontend
npm run build
```

## Configuration
Copy `CephAI-Reliable/backend/.env.example` or export environment variables:
- `CEPHAI_MAX_UPLOAD_MB` (default: `50`)
- `CEPHAI_CORS_ORIGINS` (default: `http://localhost:5173,http://127.0.0.1:5173`)
- `CEPHAI_ANALYSIS_TTL_SECONDS` (default: `3600`)
- `CEPHAI_MAX_STORED_ANALYSES` (default: `25`)
- `CEPHAI_USE_GPU` (default: `false`)
- `CEPHAI_DETECTOR_STRICT` (default: `true`)
- `CEPHAI_PRELOAD_BIOMEDCLIP` (default: `false` — lazy loads on first upload for fast startup)

## Troubleshooting
- **BiomedCLIP slow on first upload:** Weights (~747 MB) and PubMedBERT tokenizer download once to `~/.cache/huggingface/hub` and are reused thereafter.
- **`transformers` missing error:** Ensure root `requirements.txt` (including `transformers==5.24.1`) is installed in the active environment.
- **Backend shows Offline in UI:** Ensure `uvicorn backend.main:app` is running on port `8000`. Vite proxies `/api` to `http://127.0.0.1:8000`.
- **Stage 0 degraded warning on synthetic images:** Non-radiographs/blank images produce empty skull masks (`mask_nonzero_pixels: 0`); test with a real lateral cephalometric radiograph for non-degraded Stage 0 execution.
