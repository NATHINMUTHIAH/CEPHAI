
from io import BytesIO
from PIL import Image, UnidentifiedImageError

MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB
MAX_IMAGE_PIXELS = 100_000_000
ALLOWED_FORMATS = {"JPEG", "PNG", "BMP", "TIFF"}

def validate_image(image_bytes):
    """Check file size, image format, integrity and successful decoding."""

    if not isinstance(image_bytes, bytes) or len(image_bytes) == 0:
        return {"valid": False, "reason": "Empty or missing image file."}

    if len(image_bytes) > MAX_FILE_SIZE:
        return {"valid": False, "reason": "Image exceeds the 50 MB size limit."}

    try:
        with Image.open(BytesIO(image_bytes)) as img:
            image_format = img.format
            width, height = img.size

            if image_format not in ALLOWED_FORMATS:
                return {
                    "valid": False,
                    "reason": f"Unsupported image format: {image_format}."
                }

            if width < 64 or height < 64:
                return {
                    "valid": False,
                    "reason": "Image dimensions are too small."
                }

            if width * height > MAX_IMAGE_PIXELS:
                return {
                    "valid": False,
                    "reason": "Image dimensions exceed the pixel limit."
                }

            img.verify()

        # Verify structure and force full decoding.
        with Image.open(BytesIO(image_bytes)) as img:
            img.load()

        return {
            "valid": True,
            "reason": "Image is readable.",
            "format": image_format,
            "width": width,
            "height": height
        }

    except (UnidentifiedImageError, OSError, ValueError, SyntaxError) as exc:
        return {
            "valid": False,
            "reason": f"Unreadable or corrupted image: {type(exc).__name__}."
        }
    except Exception as exc:
        return {
            "valid": False,
            "reason": f"Image validation failed: {type(exc).__name__}."
        }
