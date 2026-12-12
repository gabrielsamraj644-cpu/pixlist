"""
Utility functions for Pixlist.

Small helper functions for image handling, text formatting, and export operations.
Kept separate from both the UI and the AI client for clarity.
"""

import io
import re
from typing import Optional

from PIL import Image


# Allowed image formats for upload
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
}

# Maximum file size: 10 MB
MAX_FILE_SIZE_MB = 10
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024


def is_allowed_file(filename: str, mime_type: Optional[str] = None) -> bool:
    """Check whether a file is an allowed image type.

    Checks both the file extension and, if provided, the MIME type.
    """
    ext = _get_extension(filename)
    if ext not in ALLOWED_EXTENSIONS:
        return False

    if mime_type and mime_type not in ALLOWED_MIME_TYPES:
        return False

    return True


def _get_extension(filename: str) -> str:
    """Return the lowercase file extension, including the leading dot."""
    return "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""


def validate_image(file_obj) -> tuple[bool, str]:
    """Validate an uploaded image file.

    Checks:
    - File extension is allowed
    - File size is within limits
    - The file is a valid, readable image

    Returns:
        (is_valid: bool, message: str)
    """
    # Check file extension
    filename = getattr(file_obj, "name", "")
    if not is_allowed_file(filename):
        return False, f"Unsupported file type. Please upload JPG, JPEG, or PNG images (max {MAX_FILE_SIZE_MB} MB)."

    # Check file size
    file_obj.seek(0, 2)  # Seek to end
    size = file_obj.tell()
    file_obj.seek(0)  # Reset to beginning

    if size > MAX_FILE_SIZE_BYTES:
        return False, f"File too large. Maximum size is {MAX_FILE_SIZE_MB} MB."

    if size == 0:
        return False, "The uploaded file appears to be empty."

    # Verify it is a valid image by attempting to open it
    try:
        image = Image.open(file_obj)
        image.verify()  # Verify it is a valid image without fully decoding
    except Exception:
        return False, "The uploaded file is not a valid image."

    return True, "Image looks good!"


def load_image(file_obj) -> Optional[Image.Image]:
    """Load an image from a file-like object.

    Returns a Pillow Image object, or None if loading fails.
    """
    try:
        file_obj.seek(0)
        return Image.open(file_obj)
    except Exception:
        return None


def image_to_bytes(image: Image.Image, format: str = "JPEG", quality: int = 85) -> bytes:
    """Convert a Pillow Image to bytes for display or processing.

    Args:
        image: The Pillow Image to convert.
        format: Output format ('JPEG' or 'PNG').
        quality: JPEG quality (1-100). Ignored for PNG.

    Returns:
        Bytes of the encoded image.
    """
    buf = io.BytesIO()
    # Convert RGBA or P mode to RGB for JPEG
    if format.upper() == "JPEG" and image.mode in ("RGBA", "P"):
        image = image.convert("RGB")
    image.save(buf, format=format, quality=quality)
    return buf.getvalue()


def build_export_text(listing: dict) -> str:
    """Build a plain-text representation of a product listing for export.

    The output is formatted as a clean, readable product listing that a seller
    could copy into any platform.

    Args:
        listing: The listing dictionary from generate_product_listing().

    Returns:
        A formatted string.
    """
    lines = []

    lines.append("=" * 50)
    lines.append("PRODUCT LISTING")
    lines.append("=" * 50)
    lines.append("")

    if listing.get("product_name"):
        lines.append(f"Title: {listing['product_name']}")
        lines.append("")

    if listing.get("short_description"):
        lines.append(f"Short Description: {listing['short_description']}")
        lines.append("")

    if listing.get("detailed_description"):
        lines.append("Description:")
        lines.append("-" * 40)
        lines.append(listing["detailed_description"])
        lines.append("")

    if listing.get("category"):
        lines.append(f"Category: {listing['category']}")
        lines.append("")

    if listing.get("key_features"):
        lines.append("Key Features:")
        for feature in listing["key_features"]:
            lines.append(f"  • {feature}")
        lines.append("")

    if listing.get("keywords"):
        lines.append(f"Tags / Keywords: {listing['keywords']}")
        lines.append("")

    if listing.get("suggested_price"):
        lines.append(f"Suggested Price: {listing['suggested_price']}")
        lines.append("")

    if listing.get("suggested_price_note"):
        lines.append(f"Note: {listing['suggested_price_note']}")
        lines.append("")

    lines.append("=" * 50)

    return "\n".join(lines)


def clean_text_for_clipboard(text: str) -> str:
    """Clean text for clipboard use: remove excessive whitespace.

    Collapses multiple spaces and newlines into a single space, trims edges.
    """
    return " ".join(text.split())


# --- Light / dark mode color helpers ---

def get_color_scheme() -> dict:
    """Return a color scheme dictionary for the current Streamlit theme.

    This is used to keep some custom styling consistent with the user's
    light/dark preference. In practice, most styling is handled by Streamlit's
    built-in theme + custom CSS.
    """
    # We read this at render time from Streamlit's theme config in the UI layer.
    # This function exists as a placeholder for any JS/CSS theme integration.
    return {
        "primary": "#00B4D8",       # A calm teal/cyan — professional and fresh
        "primary_dark": "#0077A0",
        "accent": "#FF6B6B",        # Warm coral for highlights
        "bg_light": "#F7F9FC",
        "bg_dark": "#0F172A",
        "text_light": "#1E293B",
        "text_dark": "#E2E8F0",
    }
