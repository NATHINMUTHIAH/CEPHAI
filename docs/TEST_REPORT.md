# CephAI-Reliable Web Application — Test & Verification Report

**Date:** 2026-12-30  
**Environment:** Windows, Conda `cephai-reliable` (Python `3.13.18`), Node.js `v26.3.0`, npm `11.16.0`  
**Disclaimer:** Software validation is not clinical validation. Review-support tool only; risk values are empirical validation frequencies, not clinical probabilities or diagnostic decisions.

## 1. Automated Regression & Backend API Suite

Command:
```powershell
cd CephAI-Reliable
python -m pytest -q tests/test_reliability_regression.py backend/tests/test_api.py
```

Result: **`25 passed, 1 warning in 11.79s`**
- Existing Streamlit regression tests (`tests/test_reliability_regression.py`): **21 / 21 passed** (untouched).
- New backend API & parity tests (`backend/tests/test_api.py`): **4 / 4 passed**:
  - `test_health_and_security_headers` — verified `/api/health` readiness flags, ONNX providers, disclaimer text, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`.
  - `test_models_status_no_paths_leaked` — verified 6 components, 25 canonical / 23 evaluated landmarks, `["Ba", "Pm"]` exclusion metadata, and zero leaked filesystem paths.
  - `test_invalid_uploads_and_error_handling` — verified HTTP 400 on `.exe` extension, empty PNG, corrupt PNG, malformed analysis IDs, path traversal attempt, and HTTP 404 on unknown hex ID.
  - `test_end_to_end_pipeline_and_parity_with_streamlit` — executed full synthetic pipeline (25 landmarks, 253 geometry pairs, 23 Cell98 RF scores, CSV & JSON export, DELETE purge) and verified **numerical parity (`abs=1e-12`)** against original `app.py` helper functions (`calculate_risk`, `make_report`, `add_experimental_review_scores`, `make_csv`).

*(1 harmless warning: Starlette deprecation notice recommending `httpx2` with `TestClient`.)*

## 2. Live HTTP Backend & BiomedCLIP Probe

Executed against live `uvicorn backend.main:app` on `127.0.0.1:8000`:
- `GET /api/health` → **HTTP 200** (`status: "ok"`, all 5 local components ready: detector, Stage 0, risk model, geometry engine, Cell98 RF; ONNX providers: `['AzureExecutionProvider', 'CPUExecutionProvider']`).
- `GET /api/models` → **HTTP 200** (`6` components reported).
- `POST /api/analyze/sync` (synthetic `256×256` blank PNG) → **HTTP 200**, `status: "rejected"`, `predicted_class: "frontal_skull_radiograph"`, `accepted_candidate: false`, `confidence: 0.9448` (confirming live BiomedCLIP gate works end-to-end).
- `DELETE /api/analysis/{id}` → **HTTP 200** (`deleted: true`).

## 3. Frontend Build Verification

Command:
```powershell
cd CephAI-Reliable\frontend
npm run build
```

Result: **Passed (zero TypeScript errors, zero Vite build errors)**
- `tsc -b` passed under strict mode (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`).
- Vite `v6.4.6` transformed `2022` modules and built in `7.32s`:
  - `dist/index.html` — `1.07 kB` (gzip `0.58 kB`)
  - `dist/assets/index-J29qHOSb.css` — `35.19 kB` (gzip `6.28 kB`)
  - `dist/assets/index-uAin0SaB.js` — `672.42 kB` (gzip `186.95 kB`)
- `npm install`: `0 vulnerabilities`. *(Note: `esbuild` postinstall warning & Recharts v2 deprecation notice are harmless; bundle builds cleanly.)*

## 4. Not Yet Verified (Requires Authorized Sample Radiograph)
- **Real lateral cephalogram X-ray inference & visual coordinate-alignment sign-off:** The extracted release excludes training/evaluation datasets and contains no real X-ray files. Once you supply a sample `.png`/`.jpg`/`.jpeg` lateral cephalogram in the workspace UI (`http://127.0.0.1:5173`), verify:
  - BiomedCLIP accepts `lateral_cephalogram`.
  - Stage 0 substages report non-degraded execution on a real radiograph.
  - All 25 SVG landmark markers align visually with the anatomy across zoom/pan levels.
- **Clean-machine deployment test:** Verified in the local `cephai-reliable` conda env and local Node `v26.3.0`; cross-OS/clean-VM installation was not executed here.
