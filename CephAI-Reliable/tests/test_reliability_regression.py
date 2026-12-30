
import ast
import hashlib
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest

PROJECT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT))
sys.path.insert(0, str(PROJECT.parent / 'cephtrace-research'))

from reliability.geometry_engine import GeometryEngine

APP_PATH = PROJECT / "app.py"
RISK_PATH = PROJECT / "reliability" / "risk_model.json"
REFERENCE_PATH = (
    PROJECT / "research" / "phase1_cell14_geometry_audit"
    / "training_geometry_reference.csv"
)
MODEL_DIR = (
    PROJECT / "research" / "visual_failure_review" / "cell98"
)

EXPECTED_MODEL_LANDMARKS = {
    "A", "ANS", "Ar", "B", "Co", "Gn", "Go",
    "L1_root", "L1_tip", "LL", "Me", "N", "Or",
    "Po", "PNS", "Pog", "Pog_soft", "Prn", "S",
    "Sn", "U1_root", "U1_tip", "UL"
}


def load_app_functions():
    """Load selected app functions without executing Streamlit UI code."""
    source = APP_PATH.read_text(encoding="utf-8")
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
        if isinstance(node, ast.FunctionDef)
        and node.name in selected
    ]

    # Streamlit decorators are unnecessary for direct unit testing.
    # Remove decorators only from the extracted AST copies.
    for node in definitions:
        node.decorator_list = []

    found = {node.name for node in definitions}
    assert found == selected, f"Missing app functions: {selected - found}"

    namespace = {
        "__file__": str(APP_PATH),
        "json": json,
        "hashlib": hashlib,
        "joblib": joblib,
        "np": np,
        "pd": pd,
        "GeometryEngine": GeometryEngine,
        "ROOT": PROJECT,
        "RISK_MODEL_PATH": RISK_PATH,
        "GEOMETRY_REFERENCE_PATH": REFERENCE_PATH,
        "LANDMARK_GEOMETRY_MODEL_DIR": MODEL_DIR,
    }

    module = ast.Module(body=definitions, type_ignores=[])
    exec(compile(module, str(APP_PATH), "exec"), namespace)
    return namespace


@pytest.fixture(scope="session")
def app():
    return load_app_functions()


@pytest.fixture(scope="session")
def risk_model(app):
    return app["load_risk_model"]()


@pytest.fixture(scope="session")
def geometry_engine():
    return GeometryEngine(REFERENCE_PATH)


@pytest.fixture
def synthetic_landmarks(geometry_engine):
    names = geometry_engine.landmark_names
    points = [
        {
            "name": name,
            "x": 100.0 + i * 17.0,
            "y": 120.0 + i * 11.0,
            "confidence_score": 0.85,
            "confidence": "high",
            "tier": "high",
        }
        for i, name in enumerate(names)
    ]

    # Preserve the detector's two additional non-scored landmarks.
    points.extend([
        {
            "name": "Pm", "x": 400.0, "y": 500.0,
            "confidence_score": 0.75
        },
        {
            "name": "Ba", "x": 450.0, "y": 550.0,
            "confidence_score": 0.75
        },
    ])
    return points


def test_risk_model_has_23_supported_landmarks(risk_model):
    assert len(risk_model) == 23
    assert set(risk_model) == EXPECTED_MODEL_LANDMARKS


def test_risk_confidence_bins_and_levels(app):
    model = {
        "X": {
            "0.0-0.2": {
                "samples": 40,
                "risk_over_50": 0.45,
                "risk_over_100": 0.20,
            },
            "0.2-0.4": {
                "samples": 12,
                "risk_over_50": 0.25,
                "risk_over_100": 0.10,
            },
            "0.4-0.6": {
                "samples": 8,
                "risk_over_50": 0.10,
                "risk_over_100": 0.05,
            },
            "base_risk_over_50": 0.30,
            "base_risk_over_100": 0.12,
        }
    }

    calculate = app["calculate_risk"]

    assert calculate("X", 0.10, model)["risk_level"] == "HIGH"
    assert calculate("X", 0.25, model)["risk_level"] == "MEDIUM"
    assert calculate("X", 0.50, model)["risk_level"] == "LOW"
    assert calculate("X", 0.10, model)["samples"] == 40


def test_risk_unknown_and_fallback_support(app):
    calculate = app["calculate_risk"]

    unknown = calculate("NOT_PRESENT", 0.8, {})
    assert unknown["risk_level"] == "UNKNOWN"
    assert unknown["risk_over_50"] is None
    assert unknown["support_status"] == "UNAVAILABLE"

    model = {
        "X": {
            "0.8-1.0": {
                "samples": 2,
                "risk_over_50": 0.30,
                "risk_over_100": 0.10,
            },
            "base_risk_over_50": 0.22,
            "base_risk_over_100": 0.08,
        }
    }

    fallback = calculate("X", 0.50, model)
    assert fallback["risk_level"] == "MEDIUM"
    assert fallback["risk_over_50"] == 0.22
    assert fallback["support_source"] == "landmark_level_fallback"
    assert fallback["samples"] == 2
    assert fallback["support_status"] == "VERY LIMITED"


def test_geometry_reference_and_pair_contract(geometry_engine, synthetic_landmarks):
    result = geometry_engine.calculate(synthetic_landmarks, 1340, 1938)

    assert len(geometry_engine.pairs) == 253
    assert len(result["pair_results"]) == 253
    assert len(result["landmarks"]) == len(geometry_engine.landmark_names)
    assert result["warning_threshold"] == 3.0
    assert result["warning_type"] == "geometric_anomaly_indicator"

    for item in result["landmarks"]:
        assert np.isfinite(item["geometry_median_deviation"])
        assert np.isfinite(item["geometry_max_deviation"])
        assert isinstance(item["geometry_warning"], bool)


def test_geometry_rejects_invalid_dimensions(geometry_engine, synthetic_landmarks):
    with pytest.raises(ValueError):
        geometry_engine.calculate(synthetic_landmarks, 0, 1938)

    with pytest.raises(ValueError):
        geometry_engine.calculate(synthetic_landmarks, 1340, float("nan"))


def test_report_preserves_25_predictions_and_separate_signals(
    app, risk_model, synthetic_landmarks
):
    report = app["make_report"](
        {"landmarks": synthetic_landmarks},
        risk_model,
        1340,
        1938,
    )

    assert len(report["landmarks"]) == 25
    assert report["image_reliability"]["total_landmarks"] == 25
    assert report["geometry_screening"]["status"] == "AVAILABLE"

    names = {p["name"] for p in report["landmarks"]}
    assert "Pm" in names and "Ba" in names

    for point in report["landmarks"]:
        assert "reliability" in point

    # The empirical risk report must not fabricate experimental scores.
    assert all(
        "experimental_failure_score" not in p
        for p in report["landmarks"]
    )


def test_report_survives_geometry_failure(app, risk_model, synthetic_landmarks):
    original_loader = app["load_geometry_engine"]

    def fail_geometry():
        raise RuntimeError("Intentional test failure")

    app["load_geometry_engine"] = fail_geometry
    try:
        report = app["make_report"](
            {"landmarks": synthetic_landmarks},
            risk_model,
            1340,
            1938,
        )
    finally:
        app["load_geometry_engine"] = original_loader

    assert len(report["landmarks"]) == 25
    assert report["geometry_screening"]["status"] == "UNAVAILABLE"
    assert "Intentional test failure" in report["geometry_screening"]["reason"]
    assert all("reliability" in p for p in report["landmarks"])


def test_csv_export_contract(app, risk_model, synthetic_landmarks):
    report = app["make_report"](
        {"landmarks": synthetic_landmarks},
        risk_model,
        1340,
        1938,
    )
    table = app["make_csv"](report)

    assert len(table) == 25

    required = {
        "landmark", "x", "y", "confidence",
        "risk_over_50", "risk_over_100", "risk_level",
        "calibration_samples", "risk_support_count",
        "risk_support_source", "risk_support_status",
        "experimental_failure_score", "experimental_review_rank",
        "geometry_median_deviation", "geometry_max_deviation",
        "geometry_warning_pairs", "geometry_warning",
    }
    assert required.issubset(set(table.columns))


def test_experimental_model_artifact_integrity(app):
    model, metadata = app["load_landmark_geometry_model"]()

    assert metadata["feature_count"] == 12
    assert len(metadata["numeric_features"]) == 11
    assert len(metadata["categorical_features"]) == 1
    assert metadata["artifact_status"] == "experimental_research_candidate"
    assert list(model.classes_) == [0, 1]

    model_path = MODEL_DIR / "landmark_geometry_rf.joblib"
    digest = hashlib.sha256(model_path.read_bytes()).hexdigest()
    assert digest == metadata["model_sha256"]


def test_experimental_scoring_keeps_23_of_25_landmarks(app, synthetic_landmarks):
    features = {
        "geometry_landmark_mean": 1.0,
        "geometry_landmark_median": 0.8,
        "geometry_landmark_p90": 1.5,
        "geometry_landmark_max": 2.0,
        "geometry_landmark_pairs_over_3": 0,
        "geometry_landmark_pairs_over_5": 0,
    }

    points = []
    for point in synthetic_landmarks:
        item = dict(point)
        item["geometry"] = {
            "geometry_model_features": dict(features)
        }
        points.append(item)

    result = {"landmarks": points}
    quality = {
        "measurements": {
            "total_pixels": 1340 * 1938,
            "brightness": 100.0,
            "contrast": 50.0,
            "blur_score": 30.0,
        }
    }

    scored = app["add_experimental_review_scores"](result, quality)
    summary = scored["experimental_landmark_review"]

    assert summary["status"] == "AVAILABLE", summary.get("reason")
    assert summary["scored_landmarks"] == 23
    assert len(summary["scores"]) == 23
    assert len(scored["landmarks"]) == 25

    scored_points = [
        p for p in scored["landmarks"]
        if "experimental_failure_score" in p
    ]
    assert len(scored_points) == 23

    ranks = sorted(p["experimental_review_rank"] for p in scored_points)
    assert ranks == list(range(1, 24))

    for point in scored_points:
        assert 0.0 <= point["experimental_failure_score"] <= 1.0

    assert "not a clinical probability" in summary["interpretation"]


# ============================================================================
# Detector fallback and serialization regression tests
# ============================================================================

def test_predictor_stage0_unavailable_fallback(monkeypatch):
    """
    Stage0 unavailable must not prevent Stage1 prediction.
    The predictor must return 25 landmarks and explicitly mark degradation.
    """
    import numpy as np
    from cephtrace import predict

    predictor = predict.CephTracePredictor.__new__(
        predict.CephTracePredictor
    )
    predictor._stage0_available = False
    predictor._sessions = {"stage1": object()}

    monkeypatch.setattr(
        predict,
        "preprocess_rgb_for_stage1",
        lambda image_bytes, target_size: (
            np.zeros((1, 3, 512, 512), dtype=np.float32),
            {"original_width": 1340, "original_height": 1938},
        ),
    )

    captured = {}

    def fake_stage1(*args, **kwargs):
        captured.update(kwargs)
        return predict.Stage1Output(
            coords_orig=np.column_stack([
                np.arange(25, dtype=np.float32),
                np.arange(25, dtype=np.float32) + 10,
            ]),
            coords_heatmap=np.zeros((25, 2), dtype=np.float32),
            peaks=np.full(25, 0.85, dtype=np.float32),
            heatmaps=None,
        )

    monkeypatch.setattr(predict, "run_stage1", fake_stage1)

    result = predictor._predict_from_bytes(b"synthetic-image")

    assert len(result.landmarks) == 25
    assert result.original_width == 1340
    assert result.original_height == 1938
    assert result.degraded is True

    assert result.stage0_status == {
        "0A": False,
        "0B": False,
        "0C": False,
        "0D": False,
        "0E": False,
    }

    assert result.stage0_details["0A"]["reason"] == "stage0_unavailable"
    assert captured["attention_maps_512"] is None


def test_prediction_result_serialization_contract():
    """
    Serialized predictions must preserve all 25 landmarks and Stage0 details.
    """
    import json
    from cephtrace import predict
    from cephtrace.constants import CANONICAL_25, CONFIDENCE_LABEL_BY_LANDMARK

    landmarks = [
        predict.LandmarkPrediction(
            index=i,
            name=name,
            x=float(i * 2),
            y=float(i * 3),
            peak=0.85,
            confidence_score=0.85,
            confidence_label="HIGH",
            tier_label=CONFIDENCE_LABEL_BY_LANDMARK[name],
        )
        for i, name in enumerate(CANONICAL_25)
    ]

    status = {
        "0A": False,
        "0B": False,
        "0C": False,
        "0D": False,
        "0E": False,
    }

    details = {
        "0A": {"reason": "stage0_unavailable"},
        "0B": {},
        "0C": {},
        "0D": {},
        "0E": {},
    }

    result = predict.PredictionResult(
        landmarks=landmarks,
        original_width=1340,
        original_height=1938,
        stage0_status=status,
        stage0_details=details,
        degraded=True,
    )

    serialized = result.to_dict()
    encoded = json.dumps(serialized)
    decoded = json.loads(encoded)

    assert len(decoded["landmarks"]) == 25
    assert [x["name"] for x in decoded["landmarks"]] == list(CANONICAL_25)
    assert decoded["original_width"] == 1340
    assert decoded["original_height"] == 1938
    assert decoded["stage0_status"] == status
    assert decoded["stage0_details"]["0A"]["reason"] == "stage0_unavailable"
    assert decoded["degraded"] is True



# ============================================================================
# Stage0 partial-failure regression tests
# ============================================================================

def _mock_stage0_pipeline(
    monkeypatch,
    stage0,
    contour_success=True,
    derive_output=None,
):
    """Mock Stage0 processing while preserving run_stage0 orchestration."""

    soft_names = ("Prn", "Sn", "UL", "LL", "Pog_soft", "Pm")

    monkeypatch.setattr(
        stage0,
        "_run_phase0a",
        lambda session, image_bytes: (
            np.ones((512, 512), dtype=np.uint8),
            np.zeros((512, 512), dtype=np.uint8),
            {"scale_x": 1.0, "scale_y": 1.0},
            1000,
        ),
    )

    monkeypatch.setattr(
        stage0,
        "_run_phase0b",
        lambda mask, image: (
            {},
            {},
            {name: (float(i), float(i)) for i, name in enumerate(soft_names)},
            False,
        ),
    )

    monkeypatch.setattr(
        stage0,
        "_run_phase0c",
        lambda sessions, zone_data, meta: (
            {},
            contour_success,
            [] if contour_success else ["PNS"],
        ),
    )

    monkeypatch.setattr(
        stage0,
        "_run_phase0d",
        lambda contours, soft_tissue, meta, features: {
            name: (float(i), float(i))
            for i, name in enumerate(stage0.ANCHOR_NAMES)
        },
    )

    monkeypatch.setattr(
        stage0,
        "_run_phase0e",
        lambda session, anchors, soft_tissue, meta: derive_output,
    )

    monkeypatch.setattr(
        stage0,
        "_upsample_attention_to_512",
        lambda attention: np.zeros(
            (25, 512, 512), dtype=np.float32
        ),
    )


def _complete_stage0_sessions():
    return {
        "stage0_profile": object(),
        "stage0_contours_z1": object(),
        "stage0_contours_z2": object(),
        "stage0_contours_z3": object(),
        "stage0_contours_z4": object(),
        "stage0_derive": object(),
    }


def test_stage0_missing_required_session_returns_degraded():
    from cephtrace import stage0

    result = stage0.run_stage0(
        {"stage0_profile": object()},
        b"synthetic-image",
    )

    assert result.attention_maps is None
    assert result.degraded is True
    assert all(value is False for value in result.substage_status.values())
    assert "missing session:" in result.details["0A"]["reason"]


def test_stage0_partial_substage_failure_preserves_degraded_flag(monkeypatch):
    from cephtrace import stage0

    _mock_stage0_pipeline(
        monkeypatch,
        stage0,
        contour_success=False,
        derive_output=np.zeros((25, 256, 256), dtype=np.float32),
    )

    result = stage0.run_stage0(
        _complete_stage0_sessions(),
        b"synthetic-image",
    )

    assert result.attention_maps is not None
    assert result.substage_status["0A"] is True
    assert result.substage_status["0B"] is True
    assert result.substage_status["0C"] is False
    assert result.substage_status["0D"] is True
    assert result.substage_status["0E"] is True
    assert result.details["0C"]["missing"] == ["PNS"]
    assert result.degraded is True


def test_stage0_derive_failure_returns_no_attention_maps(monkeypatch):
    from cephtrace import stage0

    _mock_stage0_pipeline(
        monkeypatch,
        stage0,
        contour_success=True,
        derive_output=None,
    )

    result = stage0.run_stage0(
        _complete_stage0_sessions(),
        b"synthetic-image",
    )

    assert result.attention_maps is None
    assert result.substage_status["0A"] is True
    assert result.substage_status["0B"] is True
    assert result.substage_status["0C"] is True
    assert result.substage_status["0D"] is True
    assert result.substage_status["0E"] is False
    assert result.details["0E"]["mlp_ran"] is False
    assert result.degraded is True



# ============================================================================
# Stage1 and predictor API regression tests
# ============================================================================

def test_predictor_preserves_canonical_25_landmark_order(monkeypatch):
    """All 25 predictions must follow the canonical detector order."""

    from cephtrace import predict
    from cephtrace.constants import CANONICAL_25

    predictor = predict.CephTracePredictor.__new__(
        predict.CephTracePredictor
    )

    predictor._stage0_available = False
    predictor._sessions = {"stage1": object()}

    monkeypatch.setattr(
        predict,
        "preprocess_rgb_for_stage1",
        lambda image_bytes, target_size: (
            np.zeros((1, 3, 512, 512), dtype=np.float32),
            {
                "original_width": 1340,
                "original_height": 1938,
            },
        ),
    )

    peaks = np.linspace(0.1, 1.0, 25, dtype=np.float32)

    coords = np.column_stack([
        np.arange(25, dtype=np.float32) * 10,
        np.arange(25, dtype=np.float32) * 20,
    ])

    monkeypatch.setattr(
        predict,
        "run_stage1",
        lambda *args, **kwargs: predict.Stage1Output(
            coords_orig=coords,
            coords_heatmap=np.zeros((25, 2), dtype=np.float32),
            peaks=peaks,
            heatmaps=None,
        ),
    )

    result = predictor._predict_from_bytes(b"synthetic-image")

    assert len(result.landmarks) == 25

    assert [
        landmark.name for landmark in result.landmarks
    ] == list(CANONICAL_25)

    assert [
        landmark.index for landmark in result.landmarks
    ] == list(range(25))

    assert result.landmarks[0].name == CANONICAL_25[0]
    assert result.landmarks[-1].name == CANONICAL_25[-1]


def test_predictor_clips_confidence_but_preserves_raw_peak(monkeypatch):
    """Confidence score is bounded; raw peak remains available separately."""

    from cephtrace import predict

    predictor = predict.CephTracePredictor.__new__(
        predict.CephTracePredictor
    )

    predictor._stage0_available = False
    predictor._sessions = {"stage1": object()}

    monkeypatch.setattr(
        predict,
        "preprocess_rgb_for_stage1",
        lambda image_bytes, target_size: (
            np.zeros((1, 3, 512, 512), dtype=np.float32),
            {
                "original_width": 1340,
                "original_height": 1938,
            },
        ),
    )

    peaks = np.full(25, 0.75, dtype=np.float32)
    peaks[0] = -0.25
    peaks[1] = 1.25

    monkeypatch.setattr(
        predict,
        "run_stage1",
        lambda *args, **kwargs: predict.Stage1Output(
            coords_orig=np.zeros((25, 2), dtype=np.float32),
            coords_heatmap=np.zeros((25, 2), dtype=np.float32),
            peaks=peaks,
            heatmaps=None,
        ),
    )

    result = predictor._predict_from_bytes(b"synthetic-image")

    first = result.landmarks[0]
    second = result.landmarks[1]

    assert first.peak == pytest.approx(-0.25)
    assert first.confidence_score == 0.0

    assert second.peak == pytest.approx(1.25)
    assert second.confidence_score == 1.0

    assert all(
        0.0 <= landmark.confidence_score <= 1.0
        for landmark in result.landmarks
    )


def test_predict_from_array_rejects_invalid_dimensions():
    """Unsupported array shapes must fail explicitly."""

    from cephtrace import predict

    predictor = predict.CephTracePredictor.__new__(
        predict.CephTracePredictor
    )

    invalid_arrays = [
        np.zeros((100,), dtype=np.uint8),
        np.zeros((100, 100, 1), dtype=np.uint8),
        np.zeros((100, 100, 4), dtype=np.uint8),
    ]

    for array in invalid_arrays:
        with pytest.raises(ValueError):
            predictor.predict_from_array(array)


def test_predict_from_array_accepts_grayscale_and_rgb(monkeypatch):
    """Valid grayscale and RGB arrays must enter the common byte pipeline."""

    from cephtrace import predict

    predictor = predict.CephTracePredictor.__new__(
        predict.CephTracePredictor
    )

    captured = []

    def fake_predict_from_bytes(image_bytes):
        assert isinstance(image_bytes, bytes)
        assert len(image_bytes) > 0
        captured.append(image_bytes)
        return len(captured)

    monkeypatch.setattr(
        predictor,
        "_predict_from_bytes",
        fake_predict_from_bytes,
    )

    grayscale = np.zeros((128, 160), dtype=np.uint8)
    rgb = np.zeros((128, 160, 3), dtype=np.uint8)

    grayscale_result = predictor.predict_from_array(grayscale)
    rgb_result = predictor.predict_from_array(rgb)

    assert grayscale_result == 1
    assert rgb_result == 2
    assert len(captured) == 2
    assert captured[0] != b""
    assert captured[1] != b""


def test_predict_batch_preserves_input_order(monkeypatch):
    """Batch API must preserve order and independently call predict."""

    from cephtrace import predict

    predictor = predict.CephTracePredictor.__new__(
        predict.CephTracePredictor
    )

    calls = []

    def fake_predict(path):
        calls.append(path)
        return {"source": str(path)}

    monkeypatch.setattr(predictor, "predict", fake_predict)

    paths = [
        "image_03.png",
        "image_01.png",
        "image_02.png",
    ]

    results = predictor.predict_batch(paths)

    assert calls == paths
    assert len(results) == 3
    assert [item["source"] for item in results] == paths


def test_stage1_confidence_label_boundaries():
    """Confidence labels must be deterministic at their boundaries."""

    from cephtrace.stage1 import peak_to_confidence_label

    values = [
        0.0,
        0.25,
        0.50,
        0.75,
        1.0,
    ]

    labels = [
        peak_to_confidence_label(value)
        for value in values
    ]

    assert len(labels) == 5
    assert all(isinstance(label, str) for label in labels)
    assert all(label for label in labels)

    # Values immediately around boundaries must also be handled.
    for value in [
        0.249999,
        0.250001,
        0.499999,
        0.500001,
        0.749999,
        0.750001,
    ]:
        assert isinstance(
            peak_to_confidence_label(value),
            str,
        )


