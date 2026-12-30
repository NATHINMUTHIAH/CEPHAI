"""API, security, and parity tests for the CephAI-Reliable FastAPI backend."""

from __future__ import annotations

import ast
import hashlib
import io
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from PIL import Image

APP_ROOT = Path(__file__).resolve().parents[2]
if str(APP_ROOT) not in sys.path:
    sys.path.insert(0, str(APP_ROOT))

from backend.main import create_app
from backend.services.pipeline import build_csv_rows, calculate_risk as backend_calc_risk
from reliability.geometry_engine import GeometryEngine


def _make_png_bytes(width: int = 512, height: int = 512, fill: int = 120) -> bytes:
    arr = np.full((height, width, 3), fill, dtype=np.uint8)
    # Add a simple high-contrast rectangle so Laplacian variance is finite & positive
    arr[height // 4 : (3 * height) // 4, width // 4 : (3 * width) // 4] = 200
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="PNG")
    return buf.getvalue()


def _load_streamlit_app_functions():
    """Load helper functions from original app.py via AST without Streamlit UI."""
    app_path = APP_ROOT / "app.py"
    source = app_path.read_text(encoding="utf-8")
    tree = ast.parse(source)
    selected = {
        "load_geometry_engine",
        "load_risk_model",
        "load_landmark_geometry_model",
        "add_experimental_review_scores",
        "calculate_risk",
        "make_report",
        "make_csv",
    }
    definitions = [
        node for node in tree.body
        if isinstance(node, ast.FunctionDef) and node.name in selected
    ]
    for node in definitions:
        node.decorator_list = []

    ns = {
        "__file__": str(app_path),
        "json": json,
        "hashlib": hashlib,
        "joblib": joblib,
        "np": np,
        "pd": pd,
        "GeometryEngine": GeometryEngine,
        "ROOT": APP_ROOT,
        "RISK_MODEL_PATH": APP_ROOT / "reliability" / "risk_model.json",
        "GEOMETRY_REFERENCE_PATH": (
            APP_ROOT / "research" / "phase1_cell14_geometry_audit" / "training_geometry_reference.csv"
        ),
        "LANDMARK_GEOMETRY_MODEL_DIR": APP_ROOT / "research" / "visual_failure_review" / "cell98",
    }
    exec(compile(ast.Module(body=definitions, type_ignores=[]), str(app_path), "exec"), ns)
    return ns


@pytest.fixture(scope="module")
def client():
    app = create_app()
    with TestClient(app) as tc:
        yield tc


def test_health_and_security_headers(client: TestClient):
    r = client.get("/api/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert data["detector_ready"] is True
    assert data["stage0_ready"] is True
    assert data["risk_model_ready"] is True
    assert data["geometry_engine_ready"] is True
    assert data["experimental_model_ready"] is True
    assert "CPUExecutionProvider" in data["onnx_providers"]
    assert "not clinical probabilities" in data["disclaimer"]
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"


def test_models_status_no_paths_leaked(client: TestClient):
    r = client.get("/api/models")
    assert r.status_code == 200
    raw = r.text.lower()
    assert "c:\\users" not in raw
    assert "c:/users" not in raw
    assert "/content/" not in raw
    data = r.json()
    assert data["canonical_landmark_count"] == 25
    assert data["evaluated_landmark_count"] == 23
    assert data["excluded_from_experimental_scoring"] == ["Ba", "Pm"]
    assert len(data["components"]) == 6


def test_invalid_uploads_and_error_handling(client: TestClient):
    # Unsupported extension
    r = client.post(
        "/api/analyze",
        files={"file": ("malware.exe", b"MZ1234", "application/octet-stream")},
    )
    assert r.status_code == 400
    assert "Unsupported file extension" in r.json()["error"]

    # Empty PNG
    r = client.post(
        "/api/analyze",
        files={"file": ("empty.png", b"", "image/png")},
    )
    assert r.status_code == 400

    # Corrupted PNG
    r = client.post(
        "/api/analyze",
        files={"file": ("bad.png", b"not-a-real-png", "image/png")},
    )
    assert r.status_code == 400

    # Invalid analysis ID format
    r = client.get("/api/analysis/../../../etc/passwd")
    assert r.status_code in (400, 404)

    r = client.get("/api/analysis/not-a-valid-id")
    assert r.status_code == 400

    # Non-existent valid hex ID
    r = client.get("/api/analysis/" + "0" * 32)
    assert r.status_code == 404


def test_end_to_end_pipeline_and_parity_with_streamlit(client: TestClient):
    pipeline = client.app.state.pipeline
    store = client.app.state.store

    img_bytes = _make_png_bytes(1340, 1938)
    rec = store.create("synthetic_test.png")
    store.set_image(rec.analysis_id, img_bytes, "image/png")
    status, payload = pipeline.run_pipeline(
        img_bytes, ".png", skip_type_check_for_testing=True
    )
    assert status == "completed"
    store.set_status(rec.analysis_id, "completed", result=payload)

    # Check ephemeral session image endpoint
    img_resp = client.get(f"/api/image/{rec.analysis_id}")
    assert img_resp.status_code == 200
    assert img_resp.headers["content-type"] == "image/png"
    assert img_resp.headers["cache-control"] == "no-store"
    assert img_resp.headers["x-content-type-options"] == "nosniff"
    assert img_resp.content == img_bytes

    # Invalid image ID format
    assert client.get("/api/image/bad-id").status_code == 400

    # Check landmarks endpoint
    lm_resp = client.get(f"/api/landmarks/{rec.analysis_id}")
    assert lm_resp.status_code == 200
    lm_data = lm_resp.json()
    assert lm_data["total_landmarks"] == 25
    assert lm_data["original_width"] == 1340
    assert lm_data["original_height"] == 1938
    assert lm_data["image_url"] == f"/api/image/{rec.analysis_id}"

    # Check reliability endpoint
    rel_resp = client.get(f"/api/reliability/{rec.analysis_id}")
    assert rel_resp.status_code == 200
    rel_data = rel_resp.json()
    assert rel_data["geometry_screening"]["status"] == "AVAILABLE"
    assert rel_data["geometry_screening"]["reference_pairs"] == 253
    assert len(rel_data["geometry_pair_results"]) == 253
    assert rel_data["experimental_landmark_review"]["status"] == "AVAILABLE"
    assert rel_data["experimental_landmark_review"]["scored_landmarks"] == 23
    assert len(rel_data["landmarks_summary"]) == 25

    # Check CSV & JSON export
    csv_resp = client.get(f"/api/export/{rec.analysis_id}?format=csv")
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    csv_df = pd.read_csv(io.StringIO(csv_resp.text))
    assert len(csv_df) == 25

    json_resp = client.get(f"/api/export/{rec.analysis_id}?format=json")
    assert json_resp.status_code == 200
    assert len(json_resp.json()["landmarks"]) == 25

    # Numerical parity check against original app.py functions
    app_fns = _load_streamlit_app_functions()
    risk_model = app_fns["load_risk_model"]()

    raw_record = {
        "landmarks": [
            {k: lm[k] for k in ("index", "name", "x", "y", "peak", "confidence_score", "confidence", "tier") if k in lm}
            for lm in payload["landmarks"]
        ],
        "original_width": payload["original_width"],
        "original_height": payload["original_height"],
        "degraded": payload["degraded"],
        "stage0_status": payload["stage0_status"],
        "stage0_details": payload["stage0_details"],
    }
    st_report = app_fns["make_report"](raw_record, risk_model, 1340, 1938)
    st_report["image_quality"] = payload["image_quality"]
    st_report = app_fns["add_experimental_review_scores"](st_report, payload["image_quality"])

    # Compare image-level reliability
    assert payload["image_reliability"] == st_report["image_reliability"]

    # Compare every landmark's empirical risk, geometry, and experimental RF score
    for b_lm, s_lm in zip(payload["landmarks"], st_report["landmarks"]):
        assert b_lm["name"] == s_lm["name"]
        assert b_lm["reliability"] == s_lm["reliability"]
        if s_lm.get("geometry") is not None:
            assert b_lm["geometry"]["geometry_median_deviation"] == pytest.approx(
                s_lm["geometry"]["geometry_median_deviation"], abs=1e-12
            )
            assert b_lm["geometry"]["geometry_max_deviation"] == pytest.approx(
                s_lm["geometry"]["geometry_max_deviation"], abs=1e-12
            )
            assert b_lm["geometry"]["geometry_warning"] == s_lm["geometry"]["geometry_warning"]
        if "experimental_failure_score" in s_lm:
            assert b_lm["experimental_failure_score"] == pytest.approx(
                s_lm["experimental_failure_score"], abs=1e-12
            )
            assert b_lm["experimental_review_rank"] == s_lm["experimental_review_rank"]

    # Compare CSV column names & row count parity
    st_csv = app_fns["make_csv"](st_report)
    b_csv = pd.DataFrame(build_csv_rows(payload))
    assert list(b_csv.columns) == list(st_csv.columns)
    assert len(b_csv) == len(st_csv) == 25

    # Explicit risk edge-case parity
    for lm_name in ("A", "ANS", "Pm", "Ba", "S"):
        for conf in (0.0, 0.15, 0.5, 0.85, 1.0):
            assert backend_calc_risk(lm_name, conf, risk_model) == app_fns["calculate_risk"](
                lm_name, conf, risk_model
            )

    # DELETE purge (must remove both metadata and ephemeral image bytes)
    del_resp = client.delete(f"/api/analysis/{rec.analysis_id}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True
    assert client.get(f"/api/analysis/{rec.analysis_id}").status_code == 404
    assert client.get(f"/api/image/{rec.analysis_id}").status_code == 404
