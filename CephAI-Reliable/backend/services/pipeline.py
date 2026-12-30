"""Clean FastAPI adapter around the validated CephAI-Reliable ML pipeline.

Reuses existing modules without altering calculations, thresholds, model
weights, or landmark contracts. Does not depend on Streamlit runtime state.
"""

from __future__ import annotations

import hashlib
import json
import os
import sys
import tempfile
import threading
import time
from io import BytesIO
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
from PIL import Image

from backend.config.settings import Settings

# Ensure sibling project roots are importable without duplicating files
_EXPECTED_MODEL_LANDMARKS = {
    "A", "ANS", "Ar", "B", "Co", "Gn", "Go",
    "L1_root", "L1_tip", "LL", "Me", "N", "Or",
    "Po", "PNS", "Pog", "Pog_soft", "Prn", "S",
    "Sn", "U1_root", "U1_tip", "UL",
}

_RISK_BINS = (
    (0.0, 0.2, "0.0-0.2"),
    (0.2, 0.4, "0.2-0.4"),
    (0.4, 0.6, "0.4-0.6"),
    (0.6, 0.8, "0.6-0.8"),
    (0.8, 1.000001, "0.8-1.0"),
)


def calculate_risk(name: str, confidence: float, model: Dict[str, Any]) -> Dict[str, Any]:
    """Exact replica of calculate_risk in CephAI-Reliable/app.py."""
    if name not in model:
        return {
            "risk_over_50": None,
            "risk_over_100": None,
            "risk_level": "UNKNOWN",
            "samples": 0,
            "support_count": 0,
            "support_source": "unavailable",
            "support_status": "UNAVAILABLE",
        }

    confidence = max(0.0, min(float(confidence), 1.0))
    bin_name = next(
        (label for low, high, label in _RISK_BINS if low <= confidence < high),
        None,
    )

    entry = model[name].get(bin_name) if bin_name else None

    if entry:
        r50 = entry["risk_over_50"]
        r100 = entry["risk_over_100"]
        samples = int(entry["samples"])
        support_source = "confidence_bin"
    else:
        r50 = model[name]["base_risk_over_50"]
        r100 = model[name]["base_risk_over_100"]
        samples = sum(
            int(value.get("samples", 0))
            for value in model[name].values()
            if isinstance(value, dict) and "samples" in value
        )
        support_source = "landmark_level_fallback"

    if samples < 5:
        support_status = "VERY LIMITED"
    elif samples < 10:
        support_status = "LIMITED"
    elif samples < 30:
        support_status = "MODERATE"
    else:
        support_status = "BETTER SUPPORTED"

    level = (
        "HIGH" if r50 >= 0.40
        else "MEDIUM" if r50 >= 0.20
        else "LOW"
    )

    return {
        "risk_over_50": round(r50, 4),
        "risk_over_100": round(r100, 4),
        "risk_level": level,
        "samples": samples,
        "support_count": samples,
        "support_source": support_source,
        "support_status": support_status,
    }


def build_csv_rows(result: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Exact column parity with make_csv() in CephAI-Reliable/app.py."""
    rows: List[Dict[str, Any]] = []
    for p in result.get("landmarks", []):
        r = p.get("reliability") or {}
        g = p.get("geometry") or {}
        rows.append(
            {
                "landmark": p["name"],
                "x": p["x"],
                "y": p["y"],
                "confidence": p.get("confidence_score"),
                "risk_over_50": r.get("risk_over_50"),
                "risk_over_100": r.get("risk_over_100"),
                "risk_level": r.get("risk_level"),
                "calibration_samples": r.get("samples"),
                "risk_support_count": r.get("support_count"),
                "risk_support_source": r.get("support_source"),
                "risk_support_status": r.get("support_status"),
                "experimental_failure_score": p.get("experimental_failure_score"),
                "experimental_review_rank": p.get("experimental_review_rank"),
                "geometry_median_deviation": g.get("geometry_median_deviation"),
                "geometry_max_deviation": g.get("geometry_max_deviation"),
                "geometry_warning_pairs": g.get("geometry_warning_pairs"),
                "geometry_warning": g.get("geometry_warning"),
            }
        )
    return rows


StageCallback = Callable[[str, str, Optional[str], Optional[float]], None]


class CephAIPipelineService:
    """Thread-safe singleton managing validated CephAI-Reliable components."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._init_paths()

        self._detector_lock = threading.Lock()
        self._biomedclip_lock = threading.Lock()
        self._rf_lock = threading.Lock()

        self._predictor: Any = None
        self._predictor_error: Optional[str] = None
        self._onnx_providers: List[str] = []

        self._risk_model: Optional[Dict[str, Any]] = None
        self._risk_model_error: Optional[str] = None

        self._geometry_engine: Any = None
        self._geometry_error: Optional[str] = None

        self._rf_model: Any = None
        self._rf_metadata: Optional[Dict[str, Any]] = None
        self._rf_error: Optional[str] = None

        self._biomedclip_loaded = False
        self._biomedclip_error: Optional[str] = None

        # Existing module functions imported lazily after path setup
        self._validate_image = None
        self._assess_image_quality = None
        self._classify_image_type = None
        self._load_biomedclip_raw = None

    def _init_paths(self) -> None:
        app_str = str(self.settings.app_root)
        det_str = str(self.settings.detector_root)
        if app_str not in sys.path:
            sys.path.insert(0, app_str)
        if det_str not in sys.path:
            sys.path.insert(0, det_str)

    def startup(self) -> None:
        """Load fast local artifacts at server startup (no network calls)."""
        from reliability.image_integrity import validate_image
        from reliability.image_quality import assess_image_quality
        from reliability.geometry_engine import GeometryEngine

        self._validate_image = validate_image
        self._assess_image_quality = assess_image_quality

        # ONNX Runtime providers
        try:
            import onnxruntime as ort
            self._onnx_providers = list(ort.get_available_providers())
        except Exception:
            self._onnx_providers = []

        # 1. CephTrace v4 detector (Stage 0 + Stage 1 ONNX models)
        try:
            from cephtrace import CephTracePredictor

            self._predictor = CephTracePredictor(
                model_dir=self.settings.model_dir,
                use_gpu=self.settings.detector_use_gpu,
                strict=self.settings.detector_strict,
            )
            self._predictor_error = None
        except Exception as exc:
            self._predictor = None
            self._predictor_error = type(exc).__name__

        # 2. Empirical risk model JSON
        try:
            with open(self.settings.risk_model_path, encoding="utf-8") as f:
                self._risk_model = json.load(f)
            self._risk_model_error = None
        except Exception as exc:
            self._risk_model = None
            self._risk_model_error = type(exc).__name__

        # 3. Geometry engine reference CSV (253 landmark pairs)
        try:
            self._geometry_engine = GeometryEngine(self.settings.geometry_reference_path)
            self._geometry_error = None
        except Exception as exc:
            self._geometry_engine = None
            self._geometry_error = type(exc).__name__

        # 4. Experimental Cell98 RF pipeline with SHA-256 verification
        try:
            model_path = self.settings.experimental_model_dir / "landmark_geometry_rf.joblib"
            meta_path = self.settings.experimental_model_dir / "model_metadata.json"
            if not model_path.exists() or not meta_path.exists():
                raise FileNotFoundError("Experimental model artifacts missing.")

            with open(meta_path, encoding="utf-8") as f:
                metadata = json.load(f)

            digest = hashlib.sha256(model_path.read_bytes()).hexdigest()
            if digest != metadata.get("model_sha256"):
                raise ValueError("Experimental model SHA256 verification failed.")

            model = joblib.load(model_path)
            expected_features = metadata["numeric_features"] + metadata["categorical_features"]
            if len(expected_features) != metadata["feature_count"]:
                raise ValueError("Model metadata feature count mismatch.")

            self._rf_model = model
            self._rf_metadata = metadata
            self._rf_error = None
        except Exception as exc:
            self._rf_model = None
            self._rf_metadata = None
            self._rf_error = type(exc).__name__

        # Optional BiomedCLIP warmup
        if self.settings.preload_biomedclip:
            try:
                self._ensure_biomedclip()
            except Exception as exc:
                self._biomedclip_error = type(exc).__name__

    def _ensure_biomedclip(self) -> None:
        if self._biomedclip_loaded and self._classify_image_type is not None:
            return
        with self._biomedclip_lock:
            if self._biomedclip_loaded and self._classify_image_type is not None:
                return
            from reliability.image_type_validator import (
                _load_biomedclip,
                classify_image_type,
            )

            # Warm the model using the underlying cached loader so it is
            # definitely loaded into memory before returning.
            self._load_biomedclip_raw = _load_biomedclip
            self._classify_image_type = classify_image_type
            # Trigger load (uses st.cache_resource when streamlit is installed)
            probe = Image.fromarray(np.full((64, 64, 3), 128, dtype=np.uint8))
            _ = self._classify_image_type(probe)
            self._biomedclip_loaded = True
            self._biomedclip_error = None

    def get_health(self) -> Dict[str, Any]:
        detector_ready = self._predictor is not None
        stage0_ready = bool(detector_ready and self._predictor.stage0_available)
        risk_ready = self._risk_model is not None
        geo_ready = self._geometry_engine is not None
        rf_ready = self._rf_model is not None

        overall_ok = detector_ready and risk_ready and geo_ready and rf_ready
        return {
            "status": "ok" if overall_ok else "degraded",
            "service": self.settings.app_name,
            "version": self.settings.app_version,
            "detector_ready": detector_ready,
            "stage0_ready": stage0_ready,
            "risk_model_ready": risk_ready,
            "geometry_engine_ready": geo_ready,
            "experimental_model_ready": rf_ready,
            "biomedclip_loaded": self._biomedclip_loaded,
            "onnx_providers": self._onnx_providers,
        }

    def get_models_status(self) -> Dict[str, Any]:
        stage0_keys = {}
        stage1_loaded = False
        if self._predictor is not None:
            loaded_map = dict(self._predictor.loaded_models)
            stage1_loaded = bool(loaded_map.get("stage1", False))
            stage0_keys = {k: bool(v) for k, v in loaded_map.items() if k != "stage1"}

        components = [
            {
                "name": "CephTrace v4 Stage 1 (HRNet-W32 + DARK)",
                "available": stage1_loaded,
                "details": {
                    "providers": self._onnx_providers,
                    "output_landmarks": 25,
                    "error": self._predictor_error,
                },
            },
            {
                "name": "CephTrace v4 Stage 0 (Anatomical Zone Priors)",
                "available": bool(self._predictor and self._predictor.stage0_available),
                "details": {
                    "models": stage0_keys,
                    "strict_mode": self.settings.detector_strict,
                },
            },
            {
                "name": "BiomedCLIP Image-Type Validator",
                "available": True if self._biomedclip_error is None else False,
                "details": {
                    "loaded_in_memory": self._biomedclip_loaded,
                    "load_mode": "lazy_on_first_request" if not self._biomedclip_loaded else "cached",
                    "model_id": "microsoft/BiomedCLIP-PubMedBERT_256-vit_base_patch16_224",
                    "error": self._biomedclip_error,
                },
            },
            {
                "name": "Empirical Landmark Risk Model",
                "available": self._risk_model is not None,
                "details": {
                    "landmark_keys": len(self._risk_model) if self._risk_model else 0,
                    "thresholds": {"HIGH": ">= 0.40", "MEDIUM": "0.20–0.40", "LOW": "< 0.20"},
                    "error": self._risk_model_error,
                },
            },
            {
                "name": "Anatomical Geometry Engine",
                "available": self._geometry_engine is not None,
                "details": {
                    "reference_pairs": len(self._geometry_engine.pairs) if self._geometry_engine else 0,
                    "evaluated_landmarks": len(self._geometry_engine.landmark_names) if self._geometry_engine else 0,
                    "warning_threshold": 3.0,
                    "error": self._geometry_error,
                },
            },
            {
                "name": "Experimental Cell98 Random Forest (Research Only)",
                "available": self._rf_model is not None,
                "details": {
                    "status": "experimental_research_candidate",
                    "scored_landmarks": self._rf_metadata["landmark_count"] if self._rf_metadata else 0,
                    "feature_count": self._rf_metadata["feature_count"] if self._rf_metadata else 0,
                    "sha256_verified": self._rf_model is not None,
                    "interpretation": "Uncalibrated ranking signal; not a clinical probability.",
                    "error": self._rf_error,
                },
            },
        ]
        return {"components": components}

    def validate_image_bytes(self, image_bytes: bytes) -> Dict[str, Any]:
        if self._validate_image is None:
            from reliability.image_integrity import validate_image
            self._validate_image = validate_image
        return self._validate_image(image_bytes)

    def _run_empirical_risk_and_geometry(
        self,
        record: Dict[str, Any],
        image_width: int,
        image_height: int,
    ) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
        """Exact parity with make_report() in CephAI-Reliable/app.py."""
        if self._risk_model is None:
            raise RuntimeError("Empirical risk model is unavailable.")

        landmarks = record.get("landmarks", [])
        enriched: List[Dict[str, Any]] = []

        for point in landmarks:
            point_copy = dict(point)
            confidence = point_copy.get(
                "confidence_score",
                point_copy.get("confidence", 0),
            )
            point_copy["reliability"] = calculate_risk(
                point_copy["name"], confidence, self._risk_model
            )
            enriched.append(point_copy)

        known = [
            p["reliability"]
            for p in enriched
            if p["reliability"]["risk_level"] != "UNKNOWN"
        ]
        high = sum(r["risk_level"] == "HIGH" for r in known)
        medium = sum(r["risk_level"] == "MEDIUM" for r in known)
        unknown = len(enriched) - len(known)

        priority = (
            "HIGH" if high
            else "MEDIUM" if medium
            else "LOW" if known
            else "UNKNOWN"
        )
        max_risk = max((r["risk_over_50"] for r in known), default=None)

        result = dict(record)
        result["landmarks"] = enriched
        result["image_reliability"] = {
            "review_priority": priority,
            "max_landmark_risk_over_50": max_risk,
            "high_risk_landmarks": high,
            "medium_risk_landmarks": medium,
            "unknown_landmarks": unknown,
            "total_landmarks": len(enriched),
        }

        pair_results: List[Dict[str, Any]] = []
        try:
            if self._geometry_engine is None:
                raise RuntimeError("Geometry engine is unavailable.")

            geometry_result = self._geometry_engine.calculate(
                enriched, image_width, image_height
            )
            geometry_by_name = {
                item["landmark"]: dict(item)
                for item in geometry_result["landmarks"]
            }
            pair_deviations: Dict[str, List[float]] = {
                name: [] for name in geometry_by_name
            }

            for pair in geometry_result["pair_results"]:
                deviation = float(pair["robust_deviation"])
                pair_deviations[pair["landmark_a"]].append(deviation)
                pair_deviations[pair["landmark_b"]].append(deviation)

            for name, values_list in pair_deviations.items():
                values = np.asarray(values_list, dtype=float)
                if len(values) == 0 or not np.isfinite(values).all():
                    raise ValueError(f"Invalid pairwise geometry deviations for {name}")
                geometry_by_name[name]["geometry_model_features"] = {
                    "geometry_landmark_mean": float(np.mean(values)),
                    "geometry_landmark_median": float(np.median(values)),
                    "geometry_landmark_p90": float(np.percentile(values, 90)),
                    "geometry_landmark_max": float(np.max(values)),
                    "geometry_landmark_pairs_over_3": int(np.sum(values > 3.0)),
                    "geometry_landmark_pairs_over_5": int(np.sum(values > 5.0)),
                }

            for point in enriched:
                point["geometry"] = geometry_by_name.get(point["name"])

            warning_names = [
                item["landmark"]
                for item in geometry_result["landmarks"]
                if item["geometry_warning"]
            ]

            pair_results = sorted(
                geometry_result["pair_results"],
                key=lambda item: float(item["robust_deviation"]),
                reverse=True,
            )

            result["geometry_screening"] = {
                "status": "AVAILABLE",
                "warning_type": geometry_result["warning_type"],
                "warning_threshold": geometry_result["warning_threshold"],
                "warning_landmark_count": len(warning_names),
                "warning_landmarks": warning_names,
                "reference_pairs": len(geometry_result["pair_results"]),
            }
        except Exception as exc:
            for point in enriched:
                point["geometry"] = None
            result["geometry_screening"] = {
                "status": "UNAVAILABLE",
                "reason": str(exc),
                "warning_landmark_count": None,
                "warning_landmarks": [],
            }

        return result, pair_results

    def _run_experimental_review(
        self,
        result: Dict[str, Any],
        quality_result: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Exact parity with add_experimental_review_scores() in app.py."""
        try:
            if self._rf_model is None or self._rf_metadata is None:
                raise RuntimeError("Experimental landmark model artifacts unavailable.")

            measurements = quality_result["measurements"]
            total_pixels = max(int(measurements["total_pixels"]), 1)

            points = result.get("landmarks", [])
            names = [str(point.get("name", "")) for point in points]
            if len(names) != len(set(names)):
                raise ValueError("Duplicate landmark names in detector output.")

            available_names = set(names)
            missing = sorted(_EXPECTED_MODEL_LANDMARKS - available_names)
            if missing:
                raise ValueError(f"Missing required model landmarks: {missing}")

            model_points = [
                point for point in points
                if str(point.get("name", "")) in _EXPECTED_MODEL_LANDMARKS
            ]
            if len(model_points) != 23:
                raise ValueError(
                    f"Expected 23 supported model landmarks; received {len(model_points)}."
                )

            rows = []
            for point in model_points:
                geometry_record = point.get("geometry") or {}
                geometry = geometry_record.get("geometry_model_features")
                if not geometry:
                    raise ValueError(
                        f"Geometry model features unavailable for {point.get('name')}."
                    )
                confidence = point.get("confidence_score", point.get("confidence", 0))
                rows.append(
                    {
                        "confidence": float(confidence),
                        "brightness": float(measurements["brightness"]),
                        "contrast": float(measurements["contrast"]),
                        "blur_score": float(measurements["blur_score"]),
                        "log_total_pixels": float(np.log1p(total_pixels)),
                        "geometry_landmark_mean": geometry["geometry_landmark_mean"],
                        "geometry_landmark_median": geometry["geometry_landmark_median"],
                        "geometry_landmark_p90": geometry["geometry_landmark_p90"],
                        "geometry_landmark_max": geometry["geometry_landmark_max"],
                        "geometry_landmark_pairs_over_3": geometry["geometry_landmark_pairs_over_3"],
                        "geometry_landmark_pairs_over_5": geometry["geometry_landmark_pairs_over_5"],
                        "landmark": str(point["name"]),
                    }
                )

            metadata = self._rf_metadata
            feature_columns = metadata["numeric_features"] + metadata["categorical_features"]
            frame = pd.DataFrame(rows, columns=feature_columns)

            with self._rf_lock:
                probabilities = self._rf_model.predict_proba(frame)
                classes = list(self._rf_model.classes_)

            if 1 not in classes:
                raise ValueError("Model does not contain positive class 1.")

            positive_index = classes.index(1)
            scores = probabilities[:, positive_index]
            if len(scores) != 23 or not np.isfinite(scores).all():
                raise ValueError("Model returned invalid or non-finite review scores.")

            ranked = sorted(
                [
                    {
                        "landmark": point["name"],
                        "experimental_failure_score": float(score),
                    }
                    for point, score in zip(model_points, scores)
                ],
                key=lambda item: item["experimental_failure_score"],
                reverse=True,
            )
            for rank, item in enumerate(ranked, start=1):
                item["review_rank"] = rank

            score_by_name = {item["landmark"]: item for item in ranked}
            for point in points:
                point.pop("experimental_failure_score", None)
                point.pop("experimental_review_rank", None)
            for point in model_points:
                item = score_by_name[point["name"]]
                point["experimental_failure_score"] = item["experimental_failure_score"]
                point["experimental_review_rank"] = item["review_rank"]

            result["experimental_landmark_review"] = {
                "status": "AVAILABLE",
                "model": "Cell98 landmark geometry RF",
                "target": "Expert error > 50 px",
                "scored_landmarks": 23,
                "excluded_detector_landmarks": sorted(available_names - _EXPECTED_MODEL_LANDMARKS),
                "interpretation": (
                    "Uncalibrated experimental model score; "
                    "not a clinical probability or diagnostic decision."
                ),
                "model_parameters": dict(metadata.get("model_parameters", {})),
                "scores": ranked,
            }
        except Exception as exc:
            result["experimental_landmark_review"] = {
                "status": "UNAVAILABLE",
                "reason": str(exc),
                "scores": [],
            }

        return result

    def _run_detector(self, image_bytes: bytes, suffix: str) -> Dict[str, Any]:
        if self._predictor is None:
            raise RuntimeError("CephTrace v4 detector is unavailable.")

        safe_suffix = suffix.lower() if suffix.lower() in {".png", ".jpg", ".jpeg"} else ".png"
        tmp_path: Optional[str] = None
        try:
            with tempfile.NamedTemporaryFile(
                prefix="cephai_", suffix=safe_suffix, delete=False
            ) as tmp:
                tmp.write(image_bytes)
                tmp_path = tmp.name

            with self._detector_lock:
                prediction = self._predictor.predict(tmp_path)
            return prediction.to_dict()
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass

    def run_pipeline(
        self,
        image_bytes: bytes,
        safe_suffix: str,
        on_stage: Optional[StageCallback] = None,
        *,
        skip_type_check_for_testing: bool = False,
    ) -> Tuple[str, Dict[str, Any]]:
        """Execute all 7 pipeline stages sequentially with real progress callbacks.

        Returns (terminal_status, payload) where terminal_status is one of:
        'completed', 'rejected'. Raises on unexpected execution failures.
        """
        def emit(key: str, status: str, message: Optional[str] = None, elapsed_ms: Optional[float] = None) -> None:
            if on_stage is not None:
                on_stage(key, status, message, elapsed_ms)

        # Stage 1: Image integrity validation
        t0 = time.perf_counter()
        emit("integrity", "running", "Validating image format, size, and readability...")
        integrity = self.validate_image_bytes(image_bytes)
        dt = (time.perf_counter() - t0) * 1000.0
        if not integrity.get("valid"):
            emit("integrity", "failed", integrity.get("reason", "Invalid image."), dt)
            for k in ("image_type", "detection", "image_quality", "geometry", "reliability", "complete"):
                emit(k, "skipped")
            return "rejected", {
                "rejection_reason": integrity.get("reason", "Invalid image."),
                "image_integrity": integrity,
            }
        emit(
            "integrity",
            "completed",
            f"{integrity['format']} · {integrity['width']} × {integrity['height']} px",
            dt,
        )

        # Decode PIL image once in memory (no permanent storage)
        with Image.open(BytesIO(image_bytes)) as opened:
            original = opened.convert("RGB")

        # Stage 2: BiomedCLIP image-type verification
        t0 = time.perf_counter()
        if skip_type_check_for_testing:
            type_result = {
                "predicted_class": "lateral_cephalogram",
                "confidence": None,
                "scores": {},
                "accepted_candidate": True,
                "skipped_for_test": True,
            }
            emit("image_type", "skipped", "Skipped in synthetic unit-test mode.", 0.0)
        else:
            emit("image_type", "running", "Verifying radiograph type with BiomedCLIP...")
            try:
                self._ensure_biomedclip()
                with self._biomedclip_lock:
                    type_result = self._classify_image_type(original.copy())
            except Exception:
                dt = (time.perf_counter() - t0) * 1000.0
                emit("image_type", "failed", "BiomedCLIP verification could not run.", dt)
                raise RuntimeError("BiomedCLIP image-type verification failed.")

            dt = (time.perf_counter() - t0) * 1000.0
            if not type_result.get("accepted_candidate"):
                emit(
                    "image_type",
                    "failed",
                    f"Classified as {type_result.get('predicted_class')} ({type_result.get('confidence', 0):.3f}).",
                    dt,
                )
                for k in ("detection", "image_quality", "geometry", "reliability", "complete"):
                    emit(k, "skipped")
                return "rejected", {
                    "rejection_reason": (
                        "Image rejected: this does not appear to be a lateral "
                        "cephalometric radiograph. Please upload a suitable image."
                    ),
                    "image_integrity": integrity,
                    "image_type": type_result,
                }
            emit(
                "image_type",
                "completed",
                f"Lateral cephalogram accepted (score {type_result['confidence']:.4f}).",
                dt,
            )

        # Stage 3: CephTrace v4 landmark detection
        t0 = time.perf_counter()
        emit("detection", "running", "Running CephTrace v4 Stage 0 + Stage 1 ONNX inference...")
        record = self._run_detector(image_bytes, safe_suffix)
        dt = (time.perf_counter() - t0) * 1000.0
        n_lm = len(record.get("landmarks", []))
        degraded_flag = bool(record.get("degraded", False))
        emit(
            "detection",
            "completed",
            f"Detected {n_lm} landmarks" + (" (Stage 0 degraded mode)." if degraded_flag else "."),
            dt,
        )

        # Stage 4: Image quality assessment
        t0 = time.perf_counter()
        emit("image_quality", "running", "Computing brightness, contrast, blur, and resolution...")
        quality_result = self._assess_image_quality(original)
        dt = (time.perf_counter() - t0) * 1000.0
        emit("image_quality", "completed", quality_result["quality_screening_status"], dt)

        # Stage 5 & 6: Empirical risk, geometry consistency, and experimental Cell98 RF
        t0 = time.perf_counter()
        emit("geometry", "running", "Evaluating 253 pairwise anatomical geometry references...")
        result, pair_results = self._run_empirical_risk_and_geometry(
            record,
            int(record["original_width"]),
            int(record["original_height"]),
        )
        geo_dt = (time.perf_counter() - t0) * 1000.0
        geo_summary = result.get("geometry_screening", {})
        if geo_summary.get("status") == "AVAILABLE":
            emit(
                "geometry",
                "completed",
                f"{geo_summary.get('warning_landmark_count', 0)} geometry warning(s) across {geo_summary.get('reference_pairs', 0)} pairs.",
                geo_dt,
            )
        else:
            emit("geometry", "failed", "Geometry screening unavailable.", geo_dt)

        t0 = time.perf_counter()
        emit("reliability", "running", "Computing empirical risks and experimental Cell98 review scores...")
        result["image_quality"] = quality_result
        result["image_integrity"] = integrity
        result["image_type"] = type_result
        result = self._run_experimental_review(result, quality_result)
        rel_dt = (time.perf_counter() - t0) * 1000.0

        exp_status = result.get("experimental_landmark_review", {}).get("status", "UNAVAILABLE")
        priority = result.get("image_reliability", {}).get("review_priority", "UNKNOWN")
        emit(
            "reliability",
            "completed",
            f"Priority: {priority} · Experimental RF: {exp_status}.",
            rel_dt,
        )

        # Attach full pairwise geometry deviations separately for the Geometry page
        result["geometry_pair_results"] = pair_results

        # Stage 7: Complete
        emit("complete", "completed", "Analysis ready for inspection.", 0.0)
        return "completed", result
