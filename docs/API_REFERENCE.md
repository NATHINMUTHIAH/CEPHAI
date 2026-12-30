# CephAI-Reliable — Backend REST API Reference

Base URL (local development): `http://127.0.0.1:8000`
Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

> **Disclaimer:** Review-support tool only. Risk values are empirical validation frequencies, not clinical probabilities or diagnostic decisions.

## Endpoints

### `GET /api/health`
Returns service readiness across the detector, Stage 0 models, empirical risk model, geometry engine, experimental Cell98 RF pipeline, BiomedCLIP load state, and available ONNX Runtime execution providers.

### `GET /api/models`
Returns per-component availability and metadata without exposing internal filesystem paths, secrets, or environment variables. Reports `canonical_landmark_count: 25`, `evaluated_landmark_count: 23`, and `excluded_from_experimental_scoring: ["Ba", "Pm"]`.

### `POST /api/analyze`
Accepts `multipart/form-data` with field `file` (PNG or JPEG, ≤ 50 MB, ≥ 64×64 px).
- Performs strict extension, MIME, size, and Pillow integrity checks synchronously (`400` / `413` on invalid uploads).
- Returns **`202 Accepted`** with an `analysis_id` (32-char lowercase hex) and the 7-stage status array.
- Executes stages 2–7 asynchronously in a background thread.

### `POST /api/analyze/sync`
Same validation and pipeline as `POST /api/analyze`, returning once processing finishes (useful for scripted verification and CLI clients).

### `GET /api/analysis/{analysis_id}`
Returns job status (`queued`, `processing`, `completed`, `rejected`, `failed`), real per-stage status/timing updates, and full `result` payload once completed. Returns `400` for malformed IDs and `404` for expired/unknown IDs.

### `GET /api/image/{analysis_id}`
Serves the ephemeral in-memory original radiograph bytes for the active session with the verified MIME type (`image/png` or `image/jpeg`), `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`. Automatically purged on `DELETE /api/analysis/{analysis_id}` or TTL expiry. Returns `400` for malformed IDs and `404` for expired/deleted sessions.

### `DELETE /api/analysis/{analysis_id}`
Immediately purges both analysis metadata and ephemeral image bytes from memory.

### `GET /api/landmarks/{analysis_id}`
Returns `original_width`, `original_height`, `degraded`, `stage0_status`, `stage0_details`, and all 25 landmarks with pixel coordinates and per-landmark reliability, geometry, and experimental scores.

### `GET /api/reliability/{analysis_id}`
Returns `image_reliability`, `image_quality`, `geometry_screening`, landmark geometry rows, sorted pairwise deviations (253 pairs), `experimental_landmark_review`, and tabular `landmarks_summary`.

### `GET /api/export/{analysis_id}?format=csv|json`
Downloads the analysis report as CSV (matching the original Streamlit `make_csv` column contract) or enriched JSON.

## Security & Error Responses
- Responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store`.
- Structured JSON errors: `{"error": "...", "code": "HTTP_400"}`. Stack traces and filesystem paths are never exposed.
- No uploaded radiographs are permanently stored on disk; temporary files created solely for ONNX inference are deleted in a `finally` block immediately after prediction.
