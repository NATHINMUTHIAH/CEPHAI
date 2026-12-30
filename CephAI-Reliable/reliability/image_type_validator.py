
import torch
import open_clip
try:
    import streamlit as st
except ImportError:
    st = None
from PIL import Image

MODEL_NAME = "hf-hub:microsoft/BiomedCLIP-PubMedBERT_256-vit_base_patch16_224"

LABELS = [
    "lateral_cephalogram",
    "panoramic_dental_radiograph",
    "frontal_skull_radiograph",
    "ordinary_photograph",
    "other_or_invalid"
]

PROMPTS = [
    "A lateral cephalometric skull radiograph used in orthodontics.",
    "A panoramic dental radiograph showing the teeth and both jaws.",
    "A frontal skull X-ray showing the skull from the front.",
    "An ordinary photograph of an animal, vehicle, or everyday object.",
    "An unrelated or invalid image that is not a medical radiograph."
]

def _load_biomedclip():

    device = "cuda" if torch.cuda.is_available() else "cpu"

    model, preprocess = open_clip.create_model_from_pretrained(MODEL_NAME)
    tokenizer = open_clip.get_tokenizer(MODEL_NAME)

    model = model.to(device)
    model.eval()

    return model, preprocess, tokenizer, device


if st is not None:
    load_biomedclip = st.cache_resource(_load_biomedclip)
else:
    load_biomedclip = _load_biomedclip


def classify_image_type(image):

    model, preprocess, tokenizer, device = load_biomedclip()

    if not isinstance(image, Image.Image):
        raise TypeError("Expected a PIL image.")

    image_tensor = preprocess(image.convert("RGB")).unsqueeze(0).to(device)
    text_tokens = tokenizer(PROMPTS).to(device)

    with torch.no_grad():
        image_features = model.encode_image(image_tensor)
        text_features = model.encode_text(text_tokens)

        image_features /= image_features.norm(dim=-1, keepdim=True)
        text_features /= text_features.norm(dim=-1, keepdim=True)

        similarities = (100.0 * image_features @ text_features.T).softmax(dim=-1)

    scores = similarities[0].cpu().tolist()
    best_index = max(range(len(scores)), key=scores.__getitem__)

    return {
        "predicted_class": LABELS[best_index],
        "confidence": float(scores[best_index]),
        "scores": dict(zip(LABELS, map(float, scores))),
        "accepted_candidate": LABELS[best_index] == "lateral_cephalogram"
    }
