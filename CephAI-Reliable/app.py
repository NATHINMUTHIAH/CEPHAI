
import json
import os
import subprocess
import tempfile
from io import BytesIO
from pathlib import Path

import pandas as pd
import numpy as np
import joblib
import hashlib
import streamlit as st
from PIL import Image, ImageDraw
from reliability.image_quality import assess_image_quality
from reliability.image_integrity import validate_image
from reliability.image_type_validator import classify_image_type
from reliability.geometry_engine import GeometryEngine

ROOT = Path(os.getenv("CEPHAI_ROOT", "/content/CephAI-Reliable"))
DETECTOR = Path(os.getenv(
    "CEPHAI_DETECTOR",
    "/content/cephtrace-research/scripts/run_inference.py"
))
MODEL_DIR = Path(os.getenv(
    "CEPHAI_MODEL_DIR",
    "/content/cephtrace-research/models"
))
RISK_MODEL_PATH = ROOT / "reliability/risk_model.json"

# Geometry reference is resolved relative to this app, not the old ROOT path.
GEOMETRY_REFERENCE_PATH = (
    Path(__file__).resolve().parent
    / "research/phase1_cell14_geometry_audit/"
      "training_geometry_reference.csv"
)

@st.cache_resource
def load_geometry_engine():
    return GeometryEngine(GEOMETRY_REFERENCE_PATH)


st.set_page_config(
    page_title="CephAI-Reliable",
    page_icon="🦷",
    layout="wide"
)

st.title("CephAI-Reliable")
st.caption("Quality-aware AI cephalometric landmark analysis")

@st.cache_data
def load_risk_model():
    with open(RISK_MODEL_PATH) as f:
        return json.load(f)



# Experimental Cell98 landmark geometry model.
LANDMARK_GEOMETRY_MODEL_DIR = (
    Path(__file__).resolve().parent
    / "research/visual_failure_review/cell98"
)

@st.cache_resource
def load_landmark_geometry_model():
    model_path = LANDMARK_GEOMETRY_MODEL_DIR / "landmark_geometry_rf.joblib"
    metadata_path = LANDMARK_GEOMETRY_MODEL_DIR / "model_metadata.json"

    if not model_path.exists() or not metadata_path.exists():
        raise FileNotFoundError("Experimental landmark model artifacts missing.")

    with open(metadata_path, encoding="utf-8") as f:
        metadata = json.load(f)

    digest = hashlib.sha256(model_path.read_bytes()).hexdigest()
    if digest != metadata.get("model_sha256"):
        raise ValueError("Experimental model SHA256 verification failed.")

    model = joblib.load(model_path)

    expected_features = (
        metadata["numeric_features"] + metadata["categorical_features"]
    )
    if len(expected_features) != metadata["feature_count"]:
        raise ValueError("Model metadata feature count mismatch.")

    return model, metadata


def add_experimental_review_scores(result, quality_result):
    """
    Adds uncalibrated research review scores for the 23 evaluated landmarks.
    Retains all 25 detector predictions and does not alter empirical risk
    or geometry warning outputs.
    """
    try:
        model, metadata = load_landmark_geometry_model()
        measurements = quality_result["measurements"]

        total_pixels = max(int(measurements["total_pixels"]), 1)

        points = result.get("landmarks", [])
        expected_landmarks = {
            "A", "ANS", "Ar", "B", "Co", "Gn", "Go",
            "L1_root", "L1_tip", "LL", "Me", "N", "Or",
            "Po", "PNS", "Pog", "Pog_soft", "Prn", "S",
            "Sn", "U1_root", "U1_tip", "UL"
        }

        names = [str(point.get("name", "")) for point in points]
        if len(names) != len(set(names)):
            raise ValueError("Duplicate landmark names in detector output.")

        available_names = set(names)
        missing = sorted(expected_landmarks - available_names)
        if missing:
            raise ValueError(
                f"Missing required model landmarks: {missing}"
            )

        model_points = [
            point for point in points
            if str(point.get("name", "")) in expected_landmarks
        ]

        if len(model_points) != 23:
            raise ValueError(
                f"Expected 23 supported model landmarks; "
                f"received {len(model_points)}."
            )

        rows = []

        for point in model_points:
            geometry_record = point.get("geometry") or {}
            geometry = geometry_record.get("geometry_model_features")

            if not geometry:
                raise ValueError(
                    f"Geometry model features unavailable for "
                    f"{point.get('name')}."
                )

            confidence = point.get(
                "confidence_score",
                point.get("confidence", 0)
            )

            rows.append({
                "confidence": float(confidence),
                "brightness": float(measurements["brightness"]),
                "contrast": float(measurements["contrast"]),
                "blur_score": float(measurements["blur_score"]),
                "log_total_pixels": float(np.log1p(total_pixels)),
                "geometry_landmark_mean": geometry["geometry_landmark_mean"],
                "geometry_landmark_median": geometry["geometry_landmark_median"],
                "geometry_landmark_p90": geometry["geometry_landmark_p90"],
                "geometry_landmark_max": geometry["geometry_landmark_max"],
                "geometry_landmark_pairs_over_3": geometry[
                    "geometry_landmark_pairs_over_3"
                ],
                "geometry_landmark_pairs_over_5": geometry[
                    "geometry_landmark_pairs_over_5"
                ],
                "landmark": str(point["name"])
            })

        feature_columns = (
            metadata["numeric_features"] +
            metadata["categorical_features"]
        )
        frame = pd.DataFrame(rows, columns=feature_columns)

        probabilities = model.predict_proba(frame)
        classes = list(model.classes_)

        if 1 not in classes:
            raise ValueError("Model does not contain positive class 1.")

        positive_index = classes.index(1)
        scores = probabilities[:, positive_index]

        if len(scores) != 23 or not np.isfinite(scores).all():
            raise ValueError(
                "Model returned an invalid number of scores or "
                "non-finite review scores."
            )

        ranked = sorted(
            [
                {
                    "landmark": point["name"],
                    "experimental_failure_score": float(score)
                }
                for point, score in zip(model_points, scores)
            ],
            key=lambda item: item["experimental_failure_score"],
            reverse=True
        )

        for rank, item in enumerate(ranked, start=1):
            item["review_rank"] = rank

        score_by_name = {
            item["landmark"]: item for item in ranked
        }

        for point in points:
            point.pop("experimental_failure_score", None)
            point.pop("experimental_review_rank", None)

        for point in model_points:
            item = score_by_name[point["name"]]
            point["experimental_failure_score"] = (
                item["experimental_failure_score"]
            )
            point["experimental_review_rank"] = item["review_rank"]

        result["experimental_landmark_review"] = {
            "status": "AVAILABLE",
            "model": "Cell98 landmark geometry RF",
            "target": "Expert error > 50 px",
            "scored_landmarks": 23,
            "excluded_detector_landmarks": sorted(
                available_names - expected_landmarks
            ),
            "interpretation": (
                "Uncalibrated experimental model score; "
                "not a clinical probability or diagnostic decision."
            ),
            "scores": ranked
        }

    except Exception as exc:
        result["experimental_landmark_review"] = {
            "status": "UNAVAILABLE",
            "reason": str(exc),
            "scores": []
        }

    return result

def calculate_risk(name, confidence, model):
    if name not in model:
        return {
            "risk_over_50": None,
            "risk_over_100": None,
            "risk_level": "UNKNOWN",
            "samples": 0,
            "support_count": 0,
            "support_source": "unavailable",
            "support_status": "UNAVAILABLE"
        }

    bins = [
        (0.0, 0.2, "0.0-0.2"),
        (0.2, 0.4, "0.2-0.4"),
        (0.4, 0.6, "0.4-0.6"),
        (0.6, 0.8, "0.6-0.8"),
        (0.8, 1.000001, "0.8-1.0")
    ]

    confidence = max(0.0, min(float(confidence), 1.0))
    bin_name = next(
        (label for low, high, label in bins
         if low <= confidence < high),
        None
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

        # The base estimate uses all observations for this landmark.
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
        "support_status": support_status
    }

def draw_landmarks(image, landmarks):
    image = image.convert("RGB")
    draw = ImageDraw.Draw(image)

    colors = {
        "HIGH": (230, 50, 50),
        "MEDIUM": (235, 160, 30),
        "LOW": (30, 170, 90),
        "UNKNOWN": (130, 130, 130)
    }

    radius = max(4, round(min(image.size) / 300))

    for point in landmarks:
        x, y = float(point["x"]), float(point["y"])

        if not (0 <= x < image.width and 0 <= y < image.height):
            continue

        level = point["reliability"]["risk_level"]
        color = colors[level]

        draw.ellipse(
            (x-radius, y-radius, x+radius, y+radius),
            fill=color,
            outline="white",
            width=2
        )

        draw.text(
            (x + radius + 2, y - radius - 2),
            point["name"],
            fill=color,
            stroke_width=1,
            stroke_fill="black"
        )

    return image

def run_detector(uploaded_file):
    if not DETECTOR.exists():
        raise FileNotFoundError(f"Detector script not found: {DETECTOR}")
    if not MODEL_DIR.exists():
        raise FileNotFoundError(f"Detector model directory not found: {MODEL_DIR}")

    suffix = Path(uploaded_file.name).suffix.lower() or ".png"

    with tempfile.TemporaryDirectory() as temp:
        temp = Path(temp)
        image_dir = temp / "images"
        image_dir.mkdir()

        image_path = image_dir / f"uploaded{suffix}"
        output_path = temp / "predictions.json"

        image_path.write_bytes(uploaded_file.getvalue())

        command = [
            "python", str(DETECTOR),
            "--image-dir", str(image_dir),
            "--model-dir", str(MODEL_DIR),
            "--output", str(output_path),
            "--strict", "--quiet"
        ]

        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=300
        )

        if result.returncode != 0:
            raise RuntimeError(
                "Detector execution failed:\n" +
                result.stderr[-4000:]
            )

        if not output_path.exists():
            raise RuntimeError("Detector did not create predictions.json")

        predictions = json.loads(output_path.read_text())

        if not predictions:
            raise RuntimeError("Detector returned no predictions.")

        # Normalize detector output into a dictionary containing landmarks.
        if isinstance(predictions, list):
            first = predictions[0]

            if isinstance(first, dict) and "landmarks" in first:
                record = first
            elif all(isinstance(p, dict) and "name" in p for p in predictions):
                record = {"landmarks": predictions}
            else:
                raise RuntimeError(
                    f"Unexpected prediction list format: {str(first)[:500]}"
                )

        elif isinstance(predictions, dict):
            if "landmarks" in predictions:
                record = predictions
            else:
                record = next(iter(predictions.values()))

        else:
            raise RuntimeError(
                f"Unexpected prediction type: {type(predictions).__name__}"
            )

        if isinstance(record, list):
            record = {"landmarks": record}

        if not isinstance(record, dict):
            raise RuntimeError(
                f"Image prediction must be a dictionary, got {type(record).__name__}"
            )

        landmarks = record.get("landmarks")

        if not isinstance(landmarks, list):
            raise RuntimeError(
                "Detector output does not contain a valid landmarks list."
            )

        return record, image_path.read_bytes()

def make_report(record, risk_model, image_width, image_height):
    landmarks = record.get("landmarks", [])
    enriched = []

    # Existing empirical risk calculation remains unchanged.
    for point in landmarks:
        point = dict(point)
        confidence = point.get(
            "confidence_score",
            point.get("confidence", 0)
        )

        point["reliability"] = calculate_risk(
            point["name"], confidence, risk_model
        )
        enriched.append(point)

    known = [
        p["reliability"] for p in enriched
        if p["reliability"]["risk_level"] != "UNKNOWN"
    ]

    high = sum(r["risk_level"] == "HIGH" for r in known)
    medium = sum(r["risk_level"] == "MEDIUM" for r in known)
    unknown = len(enriched) - len(known)

    priority = (
        "HIGH" if high else
        "MEDIUM" if medium else
        "LOW" if known else
        "UNKNOWN"
    )

    max_risk = max(
        (r["risk_over_50"] for r in known),
        default=None
    )

    result = dict(record)
    result["landmarks"] = enriched
    result["image_reliability"] = {
        "review_priority": priority,
        "max_landmark_risk_over_50": max_risk,
        "high_risk_landmarks": high,
        "medium_risk_landmarks": medium,
        "unknown_landmarks": unknown,
        "total_landmarks": len(enriched)
    }

    # Geometry screening is a separate empirical signal.
    try:
        engine = load_geometry_engine()

        geometry_result = engine.calculate(
            enriched,
            image_width,
            image_height
        )

        geometry_by_name = {
            item["landmark"]: item
            for item in geometry_result["landmarks"]
        }

        # Derive Cell98 features from the existing pairwise deviations.
        # Existing geometry screening values remain unchanged.
        pair_deviations = {
            name: [] for name in geometry_by_name
        }

        for pair in geometry_result["pair_results"]:
            deviation = float(pair["robust_deviation"])
            pair_deviations[pair["landmark_a"]].append(deviation)
            pair_deviations[pair["landmark_b"]].append(deviation)

        for name, values in pair_deviations.items():
            values = np.asarray(values, dtype=float)

            if len(values) == 0 or not np.isfinite(values).all():
                raise ValueError(
                    f"Invalid pairwise geometry deviations for {name}"
                )

            geometry_by_name[name]["geometry_model_features"] = {
                "geometry_landmark_mean": float(np.mean(values)),
                "geometry_landmark_median": float(np.median(values)),
                "geometry_landmark_p90": float(np.percentile(values, 90)),
                "geometry_landmark_max": float(np.max(values)),
                "geometry_landmark_pairs_over_3": int(np.sum(values > 3.0)),
                "geometry_landmark_pairs_over_5": int(np.sum(values > 5.0))
            }

        for point in enriched:
            point["geometry"] = geometry_by_name.get(point["name"])

        warning_names = [
            item["landmark"]
            for item in geometry_result["landmarks"]
            if item["geometry_warning"]
        ]

        result["geometry_screening"] = {
            "status": "AVAILABLE",
            "warning_type": geometry_result["warning_type"],
            "warning_threshold": geometry_result["warning_threshold"],
            "warning_landmark_count": len(warning_names),
            "warning_landmarks": warning_names,
            "reference_pairs": len(geometry_result["pair_results"])
        }

    except Exception as exc:
        # Geometry failure must never erase or block the existing risk report.
        for point in enriched:
            point["geometry"] = None

        result["geometry_screening"] = {
            "status": "UNAVAILABLE",
            "reason": str(exc),
            "warning_landmark_count": None,
            "warning_landmarks": []
        }

    return result


def make_csv(record):
    rows = []

    for p in record["landmarks"]:
        r = p["reliability"]
        g = p.get("geometry") or {}

        rows.append({
            "landmark": p["name"],
            "x": p["x"],
            "y": p["y"],
            "confidence": p.get("confidence_score"),
            "risk_over_50": r["risk_over_50"],
            "risk_over_100": r["risk_over_100"],
            "risk_level": r["risk_level"],
            "calibration_samples": r["samples"],
            "risk_support_count": r["support_count"],
            "risk_support_source": r["support_source"],
            "risk_support_status": r["support_status"],
            "experimental_failure_score": p.get(
                "experimental_failure_score"
            ),
            "experimental_review_rank": p.get(
                "experimental_review_rank"
            ),
            "geometry_median_deviation": g.get(
                "geometry_median_deviation"
            ),
            "geometry_max_deviation": g.get(
                "geometry_max_deviation"
            ),
            "geometry_warning_pairs": g.get(
                "geometry_warning_pairs"
            ),
            "geometry_warning": g.get("geometry_warning")
        })

    return pd.DataFrame(rows)


st.info(
    "Review-support tool only. Risk values are empirical validation "
    "frequencies, not clinical probabilities or diagnostic decisions."
)


@st.cache_data
def cached_image_type_check(image_bytes):
    with Image.open(BytesIO(image_bytes)) as image:
        return classify_image_type(image.copy())


uploaded = st.file_uploader(
    "Upload a lateral cephalometric image",
    type=["png", "jpg", "jpeg"]
)

if uploaded:
    image_bytes = uploaded.getvalue()
    integrity = validate_image(image_bytes)

    if not integrity["valid"]:
        st.session_state.pop("ceph_result", None)
        st.session_state.pop("ceph_image", None)
        st.error(f"Image rejected: {integrity['reason']}")

    else:
        original = Image.open(BytesIO(image_bytes)).convert("RGB")

        st.subheader("Uploaded image")
        st.image(original, caption=uploaded.name, use_container_width=True)

        st.success(
            f"Image integrity check passed — "
            f"{integrity['format']}, "
            f"{integrity['width']} × {integrity['height']} pixels."
        )

        with st.spinner("Checking image type with BiomedCLIP..."):
            type_result = cached_image_type_check(image_bytes)

        st.write("**Image-type classification:**", type_result["predicted_class"])
        st.write(
            "**BiomedCLIP score:**",
            f"{type_result['confidence']:.4f}"
        )

        if not type_result["accepted_candidate"]:
            st.session_state.pop("ceph_result", None)
            st.session_state.pop("ceph_image", None)
            st.error(
                "Image rejected: this does not appear to be a lateral "
                "cephalometric radiograph. Please upload a suitable image."
            )

        else:
            st.success("Lateral cephalogram candidate accepted.")

            if st.button("Run CephAI-Reliable analysis", type="primary"):
                try:
                    with st.spinner(
                        "Running pretrained detector and reliability analysis..."
                    ):
                        record, _ = run_detector(uploaded)
                        model = load_risk_model()
                        result = make_report(
                            record,
                            model,
                            record["original_width"],
                            record["original_height"]
                        )

                        quality_result = assess_image_quality(original)
                        result["image_quality"] = quality_result

                        # Independent experimental review signal.
                        result = add_experimental_review_scores(
                            result, quality_result
                        )

                        st.session_state["ceph_result"] = result
                        st.session_state["ceph_image"] = original

                except Exception as e:
                    st.error(str(e))

if "ceph_result" in st.session_state:
    result = st.session_state["ceph_result"]
    original = st.session_state["ceph_image"]
    # Explicitly disclose partial Stage0 inference.
    stage0_status = result.get("stage0_status") or {}
    stage0_details = result.get("stage0_details") or {}

    if result.get("degraded", False):
        failed_stages = [
            str(stage) for stage, status in stage0_status.items()
            if status is False
        ]

        st.warning(
            "DEGRADED DETECTOR INFERENCE — one or more supporting "
            "CephTrace Stage0 components did not complete successfully. "
            "Landmark predictions may still be available, but this result "
            "requires additional review."
        )

        if failed_stages:
            st.caption(
                "Stage0 components reporting failure: "
                + ", ".join(failed_stages)
            )

        missing_items = []
        for stage, details in stage0_details.items():
            if isinstance(details, dict):
                missing = details.get("missing", [])
                if missing:
                    missing_items.append(
                        f"{stage}: {', '.join(map(str, missing))}"
                    )

        if missing_items:
            st.caption(
                "Reported missing components: "
                + " | ".join(missing_items)
            )

    elif stage0_status and any(
        status is False for status in stage0_status.values()
    ):
        st.warning(
            "Stage0 status is incomplete. Please review this analysis."
        )

    landmarks = result["landmarks"]
    summary = result["image_reliability"]

    st.divider()
    st.header("Analysis results")

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Detected landmarks", len(landmarks))
    c2.metric("High-risk landmarks", summary["high_risk_landmarks"])
    c3.metric("Medium-risk landmarks", summary["medium_risk_landmarks"])
    c4.metric("Uncalibrated landmarks", summary["unknown_landmarks"])

    st.subheader("Image-level review priority")
    st.warning(
        f"{summary['review_priority']} review priority — "
        "based on the highest-risk landmark category."
    )

    # Separate anatomical geometry screening.
    geometry_summary = result.get("geometry_screening", {})

    st.subheader("Anatomical geometry screening")

    if geometry_summary.get("status") == "AVAILABLE":
        warning_count = geometry_summary["warning_landmark_count"]

        if warning_count:
            st.warning(
                f"{warning_count} landmarks have geometric anomaly flags."
            )
        else:
            st.success("No geometry anomaly flags in this analysis.")

        geometry_rows = [
            {
                "Landmark": p["name"],
                "Median deviation": (
                    p["geometry"]["geometry_median_deviation"]
                    if p.get("geometry") else None
                ),
                "Maximum deviation": (
                    p["geometry"]["geometry_max_deviation"]
                    if p.get("geometry") else None
                ),
                "Warning pairs": (
                    p["geometry"]["geometry_warning_pairs"]
                    if p.get("geometry") else None
                ),
                "Geometry warning": (
                    p["geometry"]["geometry_warning"]
                    if p.get("geometry") else None
                )
            }
            for p in landmarks
        ]

        st.dataframe(
            pd.DataFrame(geometry_rows),
            use_container_width=True,
            hide_index=True
        )

        st.caption(
            "Geometry warning: median robust pairwise deviation >= 3.0. "
            "This is an empirical research screening indicator, "
            "not a clinical threshold or probability. "
            "It is separate from the empirical landmark risk model."
        )

    else:
        st.warning(
            "Geometry screening unavailable: "
            + str(geometry_summary.get("reason", "Unknown error"))
        )

    # Experimental model output is separate from empirical risk.
    st.subheader("Experimental landmark failure review")

    experimental_review = result.get(
        "experimental_landmark_review", {}
    )

    if experimental_review.get("status") == "AVAILABLE":
        st.caption(
            "Cell98 research model. Scores are uncalibrated ranking signals "
            "for identifying landmarks that may merit review. They are not "
            "clinical probabilities or diagnostic decisions."
        )

        experimental_table = pd.DataFrame(
            experimental_review["scores"]
        )
        st.dataframe(
            experimental_table,
            use_container_width=True,
            hide_index=True
        )
    else:
        st.info(
            "Experimental landmark review unavailable: "
            + str(experimental_review.get("reason", "Unknown error"))
        )

    # Image quality assessment
    quality = result["image_quality"]
    measurements = quality["measurements"]

    st.divider()
    st.subheader("Image quality assessment")

    q1, q2, q3, q4 = st.columns(4)
    q1.metric("Brightness", f"{measurements['brightness']:.2f}")
    q2.metric("Contrast", f"{measurements['contrast']:.2f}")
    q3.metric("Blur score", f"{measurements['blur_score']:.2f}")
    q4.metric(
        "Resolution",
        f"{measurements['width']} × {measurements['height']}"
    )

    if quality["quality_screening_status"] == "REVIEW_INDICATED":
        st.warning("Image quality screening: REVIEW INDICATED")
    else:
        st.success("Image quality screening: WITHIN REFERENCE RANGE")

    st.write(quality["interpretation"])

    quality_table = pd.DataFrame([
        {"Metric": metric, "Screening flag": flag}
        for metric, flag in quality["flags"].items()
    ])

    st.dataframe(
        quality_table,
        use_container_width=True,
        hide_index=True
    )

    st.caption(
        "Reference boundaries are based on the Aariz validation "
        "dataset (n=150), using its 5th and 95th percentiles. "
        "They are not clinical thresholds or guarantees of accuracy."
    )

    left, right = st.columns([1.5, 1])

    with left:
        st.subheader("Landmark overlay")
        overlay = draw_landmarks(original, landmarks)
        st.image(overlay, use_container_width=True)

    with right:
        st.subheader("Risk legend")
        st.markdown(
            "- 🔴 **HIGH:** empirical risk ≥ 40%\n"
            "- 🟠 **MEDIUM:** empirical risk 20–40%\n"
            "- 🟢 **LOW:** empirical risk below 20%\n"
            "- ⚪ **UNKNOWN:** no calibration available"
        )
        st.caption(
            "Colours represent review priority, not clinical accuracy."
        )

    st.subheader("Landmark reliability report")

    st.caption(
        "Evidence support describes the number of observations behind "
        "each empirical risk estimate. Confidence-bin estimates use their "
        "bin sample count; fallback estimates use all observations for "
        "that landmark. Support labels are descriptive, not clinical "
        "confidence intervals."
    )

    table = make_csv(result)
    display_table = table.copy()

    for col in ["risk_over_50", "risk_over_100"]:
        display_table[col] = display_table[col].apply(
            lambda x: "Unknown" if pd.isna(x)
            else f"{x * 100:.1f}%"
        )

    st.dataframe(
        display_table,
        use_container_width=True,
        hide_index=True
    )

    st.download_button(
        "Download landmark report (CSV)",
        data=table.to_csv(index=False).encode("utf-8"),
        file_name="cephai_landmark_report.csv",
        mime="text/csv"
    )

    st.download_button(
        "Download enriched predictions (JSON)",
        data=json.dumps(result, indent=2),
        file_name="cephai_reliability_report.json",
        mime="application/json"
    )
