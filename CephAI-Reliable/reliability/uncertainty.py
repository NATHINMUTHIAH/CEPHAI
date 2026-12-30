
import json


def load_predictions(json_path):
    with open(json_path, "r") as file:
        data = json.load(file)

    landmarks = data["landmarks"]

    if isinstance(landmarks, dict):
        landmarks = [
            {"name": name, **point}
            for name, point in landmarks.items()
        ]

    return data, landmarks


def calculate_signal_risk(landmark):
    confidence = float(landmark.get("confidence_score", 0))
    risk = (1 - confidence) * 100
    return round(max(0, min(100, risk)), 2)


def analyze_landmarks(json_path):
    data, landmarks = load_predictions(json_path)
    report = []

    for landmark in landmarks:
        risk = calculate_signal_risk(landmark)

        if risk >= 70:
            status = "High review priority"
        elif risk >= 40:
            status = "Moderate review priority"
        else:
            status = "Lower review priority"

        report.append({
            "name": landmark["name"],
            "x": landmark["x"],
            "y": landmark["y"],
            "confidence": landmark.get("confidence"),
            "confidence_score": landmark.get("confidence_score"),
            "signal_risk": risk,
            "review_priority": status
        })

    report.sort(key=lambda item: item["signal_risk"], reverse=True)

    return {
        "image_width": data["original_width"],
        "image_height": data["original_height"],
        "degraded": data.get("degraded", False),
        "landmark_count": len(report),
        "landmarks": report
    }


if __name__ == "__main__":
    input_path = "/content/prediction.json"

    result = analyze_landmarks(input_path)

    print("CEPHAI-RELIABLE: INITIAL LANDMARK RISK REPORT")
    print("=" * 65)

    for lm in result["landmarks"]:
        print(
            f"{lm['name']:10} | "
            f"Confidence: {lm['confidence_score']:.3f} | "
            f"Signal risk: {lm['signal_risk']:6.2f} | "
            f"{lm['review_priority']}"
        )

    output_path = "/content/landmark_risk_report.json"

    with open(output_path, "w") as file:
        json.dump(result, file, indent=4)

    print("\\nReport saved:", output_path)
