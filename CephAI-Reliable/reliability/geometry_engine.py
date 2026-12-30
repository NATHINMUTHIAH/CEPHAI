
from pathlib import Path
import pandas as pd
import numpy as np


class GeometryEngine:
    """
    Training-reference-based geometric anomaly feature extractor.

    This module reports empirical geometric deviations.
    It does not produce clinical probabilities or diagnoses.
    """

    def __init__(self, reference_path):
        self.reference_path = Path(reference_path)

        if not self.reference_path.exists():
            raise FileNotFoundError(
                f"Geometry reference not found: {self.reference_path}"
            )

        ref = pd.read_csv(self.reference_path)

        required = {
            "landmark_a",
            "landmark_b",
            "training_n",
            "median_normalized_distance",
            "robust_scale"
        }

        missing = required - set(ref.columns)
        if missing:
            raise ValueError(
                f"Reference file missing columns: {sorted(missing)}"
            )

        if len(ref) != 253:
            raise ValueError(
                f"Expected 253 landmark pairs, found {len(ref)}"
            )

        if (ref["robust_scale"] <= 0).any():
            raise ValueError("Reference contains non-positive robust scales")

        self.reference = ref.copy()
        self.pairs = self.reference.to_dict("records")

        self.landmark_names = sorted(
            set(self.reference["landmark_a"]) |
            set(self.reference["landmark_b"])
        )

    @staticmethod
    def _normalize_landmarks(landmarks):
        """
        Accepts either:
        - dict: {landmark_name: (x, y)}
        - list: [{"name": ..., "x": ..., "y": ...}, ...]
        """
        result = {}

        if isinstance(landmarks, dict):
            for name, point in landmarks.items():
                if isinstance(point, dict):
                    x, y = point.get("x"), point.get("y")
                else:
                    x, y = point[0], point[1]

                result[str(name)] = (float(x), float(y))

        elif isinstance(landmarks, list):
            for item in landmarks:
                if not isinstance(item, dict):
                    continue
                if "name" not in item or "x" not in item or "y" not in item:
                    continue

                result[str(item["name"])] = (
                    float(item["x"]),
                    float(item["y"])
                )
        else:
            raise TypeError("landmarks must be a dict or list")

        for name, (x, y) in result.items():
            if not np.isfinite(x) or not np.isfinite(y):
                raise ValueError(f"Non-finite coordinate for {name}")

        return result

    def calculate(self, landmarks, image_width, image_height):
        """
        Calculate landmark-level geometry features.

        Normalization:
            Euclidean landmark distance / image diagonal

        Robust deviation:
            abs(normalized distance - training median) / robust scale

        Warning:
            geometry_median_deviation >= 3.0
        """
        width = float(image_width)
        height = float(image_height)

        if not np.isfinite(width) or not np.isfinite(height):
            raise ValueError("Image dimensions must be finite")

        if width <= 0 or height <= 0:
            raise ValueError("Image dimensions must be positive")

        diagonal = float(np.hypot(width, height))
        points = self._normalize_landmarks(landmarks)

        missing = sorted(set(self.landmark_names) - set(points))
        if missing:
            raise ValueError(
                "Missing required geometry landmarks: " + ", ".join(missing)
            )

        deviations = {name: [] for name in self.landmark_names}

        pair_results = []

        for row in self.pairs:
            a_name = row["landmark_a"]
            b_name = row["landmark_b"]

            ax, ay = points[a_name]
            bx, by = points[b_name]

            distance = float(np.hypot(ax - bx, ay - by))
            normalized = distance / diagonal

            median = float(row["median_normalized_distance"])
            scale = float(row["robust_scale"])

            robust_deviation = abs(normalized - median) / scale

            deviations[a_name].append(robust_deviation)
            deviations[b_name].append(robust_deviation)

            pair_results.append({
                "landmark_a": a_name,
                "landmark_b": b_name,
                "normalized_distance": normalized,
                "reference_median": median,
                "robust_deviation": robust_deviation
            })

        results = []

        for name in self.landmark_names:
            values = np.asarray(deviations[name], dtype=float)

            median_dev = float(np.median(values))
            max_dev = float(np.max(values))
            warning_pairs = int(np.sum(values > 3.0))

            results.append({
                "landmark": name,
                "geometry_median_deviation": median_dev,
                "geometry_max_deviation": max_dev,
                "geometry_warning_pairs": warning_pairs,
                "geometry_warning": bool(median_dev >= 3.0)
            })

        return {
            "landmarks": results,
            "pair_results": pair_results,
            "image_width": width,
            "image_height": height,
            "image_diagonal": diagonal,
            "warning_threshold": 3.0,
            "warning_type": "geometric_anomaly_indicator"
        }


def calculate_geometry(
    landmarks,
    image_width,
    image_height,
    reference_path
):
    """Convenience function for one-off geometry calculations."""
    engine = GeometryEngine(reference_path)
    return engine.calculate(landmarks, image_width, image_height)
