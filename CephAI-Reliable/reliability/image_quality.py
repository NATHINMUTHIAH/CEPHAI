"""Research-oriented image quality assessment for CephAI-Reliable."""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image


# Provisional reference boundaries from 150 Aariz validation images.
# These are dataset-relative screening boundaries, not clinical thresholds.
REFERENCE = {
    "brightness": {"low": 68.746, "high": 147.291},
    "contrast": {"low": 32.297, "high": 81.022},
    "blur_score": {"low": 28.025, "high": 1195.704},
    "total_pixels": {"low": 534905.6, "high": 5976362.0},
}

REFERENCE_SOURCE = "Aariz validation set (n=150)"
REFERENCE_PERCENTILES = "5th and 95th percentiles"


def assess_image_quality(image):
    """
    Calculate image-quality metrics and dataset-relative screening flags.

    Args:
        image: PIL Image or filesystem image path.

    Returns:
        Dictionary containing measurements, flags and interpretation.
    """

    if isinstance(image, (str, Path)):
        image = Image.open(image)

    if not isinstance(image, Image.Image):
        raise TypeError("image must be a PIL Image or image path")

    rgb = np.asarray(image.convert("RGB"))
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)

    height, width = gray.shape
    total_pixels = int(width * height)

    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))
    blur_score = float(cv2.Laplacian(
        gray, cv2.CV_64F
    ).var())

    measurements = {
        "width": int(width),
        "height": int(height),
        "total_pixels": total_pixels,
        "brightness": round(brightness, 4),
        "contrast": round(contrast, 4),
        "blur_score": round(blur_score, 4),
    }

    flags = {}

    for metric in ["brightness", "contrast", "blur_score", "total_pixels"]:
        value = measurements[metric]
        limits = REFERENCE[metric]

        if value < limits["low"]:
            flags[metric] = "BELOW_REFERENCE_RANGE"
        elif value > limits["high"]:
            flags[metric] = "ABOVE_REFERENCE_RANGE"
        else:
            flags[metric] = "WITHIN_REFERENCE_RANGE"

    flagged_metrics = [
        metric for metric, status in flags.items()
        if status != "WITHIN_REFERENCE_RANGE"
    ]

    result = {
        "measurements": measurements,
        "flags": flags,
        "flagged_metrics": flagged_metrics,
        "flag_count": len(flagged_metrics),
        "quality_screening_status": (
            "REVIEW_INDICATED" if flagged_metrics
            else "WITHIN_REFERENCE_RANGE"
        ),
        "reference": {
            "source": REFERENCE_SOURCE,
            "boundaries": REFERENCE_PERCENTILES,
            "clinical_thresholds": False,
        },
        "interpretation": (
            "One or more measurements fall outside the validation "
            "reference range. Consider image review."
            if flagged_metrics else
            "All measured characteristics fall within the validation "
            "reference ranges. This does not guarantee image quality "
            "or accurate landmark detection."
        ),
    }

    return result
