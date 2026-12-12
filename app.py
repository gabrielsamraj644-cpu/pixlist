"""
SmartListing AI — Main Streamlit Application

A product listing assistant for small business owners.
Upload a product photo, and the app generates a complete, editable product listing
using Google Gemini's image understanding.

Run with: streamlit run app.py
"""

import base64
import io
import time
from typing import Optional

import streamlit as st
from PIL import Image

from gemini_client import generate_product_listing, check_configuration
from utils import (
    ALLOWED_EXTENSIONS,
    MAX_FILE_SIZE_MB,
    build_export_text,
    clean_text_for_clipboard,
    image_to_bytes,
    is_allowed_file,
    load_image,
    validate_image,
)

# ---------------------------------------------------------------------------
# Page configuration and theme
# ---------------------------------------------------------------------------

st.set_page_config(
    page_title="SmartListing AI",
    page_icon="🏪",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ---------------------------------------------------------------------------
# Custom CSS — polished, modern, SaaS-style look
# ---------------------------------------------------------------------------

@st.cache_resource
def get_css() -> str:
    return """
<style>
/* ---- Base typography and spacing ---- */
:root {
    --primary: #00B4D8;
    --primary-hover: #0099BF;
    --primary-light: #E6F7FC;
    --accent: #FF6B6B;
    --card-bg: #FFFFFF;
    --card-shadow: 0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04);
    --card-shadow-hover: 0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04);
    --radius: 12px;
    --radius-sm: 8px;
}

body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto,
                 'Helvetica Neue', Arial, sans-serif;
    background-color: #F7F9FC;
    color: #1E293B;
}

/* ---- Dark mode overrides (applied by Streamlit when dark mode is on) ---- */
[data-theme="dark"] {
    --card-bg: #1E293B;
    --card-shadow: 0 1px 3px rgba(0,0,0,0.3);
    --card-shadow-hover: 0 4px 12px rgba(0,0,0,0.4);
    --primary-light: #0F2536;
    background-color: #0F172A;
    color: #E2E8F0;
}

/* ---- Sidebar styling ---- */
section.sidebar .stDeployButton {
    display: none;
}

.sidebar-header {
    padding: 24px 20px 16px;
    border-bottom: 1px solid rgba(0,0,0,0.06);
}

.sidebar-logo {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 24px;
}

.sidebar-logo-icon {
    width: 44px;
    height: 44px;
    background: var(--primary);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    color: #fff;
    box-shadow: 0 2px 8px rgba(0,180,216,0.3);
}

.sidebar-logo-text {
    font-weight: 700;
    font-size: 18px;
    color: #1E293B;
    line-height: 1.2;
}

[data-theme="dark"] .sidebar-logo-text {
    color: #E2E8F0;
}

.sidebar-logo-sub {
    font-size: 12px;
    font-weight: 400;
    color: #64748B;
    margin-top: 2px;
}

[data-theme="dark"] .sidebar-logo-sub {
    color: #94A3B8;
}

/* ---- Cards ---- */
.listing-card {
    background: var(--card-bg);
    border-radius: var(--radius);
    box-shadow: var(--card-shadow);
    padding: 24px;
    margin-bottom: 16px;
    transition: box-shadow 0.2s ease, transform 0.2s ease;
}

.listing-card:hover {
    box-shadow: var(--card-shadow-hover);
    transform: translateY(-1px);
}

.card-label {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--primary);
    margin-bottom: 6px;
}

.card-title {
    font-size: 18px;
    font-weight: 600;
    color: #0F172A;
    margin-bottom: 8px;
    word-break: break-word;
}

[data-theme="dark"] .card-title {
    color: #F1F5F9;
}

.card-text {
    font-size: 14px;
    line-height: 1.65;
    color: #475569;
}

[data-theme="dark"] .card-text {
    color: #CBD5E1;
}

/* ---- Buttons ---- */
.btn-primary {
    background: var(--primary);
    color: #fff;
    border: none;
    border-radius: var(--radius-sm);
    padding: 10px 20px;
    font-weight: 600;
    font-size: 14px;
    cursor: pointer;
    transition: background 0.15s ease, transform 0.1s ease;
    width: 100%;
}

.btn-primary:hover {
    background: var(--primary-hover);
}

.btn-primary:active {
    transform: scale(0.98);
}

.btn-secondary {
    background: transparent;
    color: #475569;
    border: 1px solid #CBD5E1;
    border-radius: var(--radius-sm);
    padding: 8px 14px;
    font-weight: 500;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.15s ease;
}

.btn-secondary:hover {
    background: var(--primary-light);
    border-color: var(--primary);
    color: var(--primary);
}

[data-theme="dark"] .btn-secondary {
    color: #CBD5E1;
    border-color: #475569;
}

[data-theme="dark"] .btn-secondary:hover {
    background: var(--primary-light);
    border-color: var(--primary);
    color: var(--primary);
}

/* ---- Upload area ---- */
.upload-area {
    border: 2px dashed #CBD5E1;
    border-radius: var(--radius);
    padding: 40px 20px;
    text-align: center;
    background: var(--card-bg);
    transition: border-color 0.2s ease, background 0.2s ease;
    cursor: pointer;
}

.upload-area:hover {
    border-color: var(--primary);
    background: var(--primary-light);
}

.upload-area-icon {
    font-size: 48px;
    color: #94A3B8;
    margin-bottom: 12px;
}

.upload-area-text {
    font-size: 14px;
    color: #64748B;
}

.upload-area-hint {
    font-size: 12px;
    color: #94A3B8;
    margin-top: 8px;
}

[data-theme="dark"] .upload-area {
    border-color: #475569;
}

[data-theme="dark"] .upload-area-icon {
    color: #64748B;
}

[data-theme="dark"] .upload-area-text {
    color: #94A3B8;
}

/* ---- Image preview ---- */
.image-preview-container {
    display: flex;
    justify-content: center;
    margin-top: 16px;
}

.image-preview {
    max-width: 100%;
    max-height: 360px;
    border-radius: var(--radius-sm);
    box-shadow: var(--card-shadow);
    object-fit: contain;
}

/* ---- Feature tags ---- */
.feature-tag {
    display: inline-block;
    background: var(--primary-light);
    color: var(--primary);
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 13px;
    font-weight: 500;
    margin: 3px 4px 3px 0;
}

[data-theme="dark"] .feature-tag {
    background: rgba(0,180,216,0.15);
    color: #5CC8E8;
}

/* ---- Keyword chips ---- */
.keyword-chip {
    display: inline-block;
    background: #F1F5F9;
    color: #475569;
    padding: 3px 10px;
    border-radius: 14px;
    font-size: 12px;
    margin: 2px 4px 2px 0;
}

[data-theme="dark"] .keyword-chip {
    background: #334155;
    color: #CBD5E1;
}

/* ---- Result section transitions ---- */
.fade-in {
    animation: fadeIn 0.4s ease forwards;
}

@keyframes fadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
}

/* ---- Status indicator ---- */
.spinner-status {
    display: flex;
    align-items: center;
    gap: 10px;
    justify-content: center;
    padding: 20px;
}

/* ---- Price highlight ---- */
.price-display {
    font-size: 28px;
    font-weight: 700;
    color: var(--primary);
    margin: 4px 0;
}

[data-theme="dark"] .price-display {
    color: #5CC8E8;
}

.price-label {
    font-size: 12px;
    color: #94A3B8;
    font-weight: 500;
}

/* ---- Note text ---- */
.note-text {
    background: #FFF7ED;
    border-left: 3px solid #FFB347;
    padding: 10px 14px;
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
    font-size: 13px;
    color: #7C4A00;
    margin-top: 8px;
}

[data-theme="dark"] .note-text {
    background: rgba(255,179,71,0.1);
    color: #FDBA74;
}

/* ---- Success toast style ---- */
.success-toast {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    background: #065F46;
    color: #fff;
    padding: 10px 24px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    box-shadow: 0 4px 16px rgba(0,0,0,0.15);
    z-index: 1000;
    animation: slideUp 0.3s ease forwards;
}

@keyframes slideUp {
    from { opacity: 0; transform: translate(-50%, 16px); }
    to   { opacity: 1; transform: translate(-50%, 0); }
}

/* ---- Empty state ---- */
.empty-state {
    text-align: center;
    padding: 32px 16px;
    color: #94A3B8;
}

.empty-state-icon {
    font-size: 40px;
    margin-bottom: 12px;
}

.empty-state-text {
    font-size: 14px;
}
</style>
"""


def inject_css():
    """Inject the custom CSS into the Streamlit page."""
    st.markdown(get_css(), unsafe_allow_html=True)


# ---------------------------------------------------------------------------
# State management helpers
# ---------------------------------------------------------------------------

def reset_listing_state():
    """Clear all listing-related state so the user can start over."""
    for key in (
        "uploaded_image",
        "image_bytes",
        "listing_generated",
        "listing_data",
        "generated_at",
    ):
        st.session_state.pop(key, None)


# ---------------------------------------------------------------------------
# UI component: Sidebar
# ---------------------------------------------------------------------------

def render_sidebar():
    """Render the sidebar with logo and app info."""
    with st.sidebar:
        # Logo and branding
        st.markdown(
            """
<div class="sidebar-header">
    <div class="sidebar-logo">
        <div class="sidebar-logo-icon">🏪</div>
        <div>
            <div class="sidebar-logo-text">SmartListing AI</div>
            <div class="sidebar-logo-sub">Product Listing Assistant</div>
        </div>
    </div>
</div>
""",
            unsafe_allow_html=True,
        )

        st.markdown("---")

        # About section
        st.markdown("### About")
        st.info(
            "**SmartListing AI** helps small business owners create professional "
            "product listings in seconds. Just upload a product photo and let AI "
            "generate the title, description, features, tags, and a price estimate."
        )

        st.markdown("### How it works")
        steps = [
            ("1. Upload", "Take or upload a clear photo of your product."),
            ("2. Generate", "Click the button and AI analyzes your image."),
            ("3. Review", "Edit the generated listing to match your product exactly."),
            ("4. Export", "Copy or download the listing to use on your selling platform."),
        ]
        for title, desc in steps:
            st.markdown(f"**{title}** — {desc}")

        st.markdown("---")

        # API status indicator
        api_configured = bool(getattr(st, "_api_configured", False))

        if api_configured:
            st.success("✓ AI connected")
            st.caption("Gemini API is configured and ready.")
        else:
            st.warning("⚠ AI not configured")
            st.caption(
                "Add your Gemini API key to the `.env` file to enable AI features. "
                "Get a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)."
            )

        st.markdown("---")

        # Reset button
        if st.button("🔄 Reset / Start Over", use_container_width=True):
            reset_listing_state()
            st.rerun()

        st.markdown("")
        st.caption(
            "SmartListing AI — built for small sellers."
        )


# ---------------------------------------------------------------------------
# UI component: Upload section
# ---------------------------------------------------------------------------

def render_upload_section() -> Optional[Image.Image]:
    """Render the image upload area and return the loaded image, if any."""
    uploaded_file = st.file_uploader(
        label="",
        type=["jpg", "jpeg", "png"],
        help=f"Upload a product photo (JPG, JPEG, or PNG, max {MAX_FILE_SIZE_MB} MB).",
        accept_multiple_files=False,
        key="product_image_uploader",
    )

    # Check if file was removed (None means cleared)
    if uploaded_file is None:
        if st.session_state.get("uploaded_image") is not None:
            # Image was removed
            st.session_state.pop("uploaded_image", None)
            st.session_state.pop("image_bytes", None)
        return None

    # Validate the uploaded file
    is_valid, message = validate_image(uploaded_file)

    if not is_valid:
        st.error(message)
        st.session_state.pop("uploaded_image", None)
        st.session_state.pop("image_bytes", None)
        return None

    # Load the image
    image = load_image(uploaded_file)
    if image is None:
        st.error("Could not load the uploaded image. Please try a different file.")
        st.session_state.pop("uploaded_image", None)
        st.session_state.pop("image_bytes", None)
        return None

    # Store in session state
    st.session_state.uploaded_image = image

    # Convert to bytes for Gemini (and for potential re-display)
    image_bytes = image_to_bytes(image, format="JPEG", quality=90)
    st.session_state.image_bytes = image_bytes

    return image


def render_image_preview():
    """Show the uploaded image with a remove/replace option."""
    image = st.session_state.get("uploaded_image")
    if image is None:
        return

    col1, col2 = st.columns([1, 4])
    with col1:
        if st.button("✕ Remove", use_container_width=True, type="secondary"):
            st.session_state.pop("uploaded_image", None)
            st.session_state.pop("image_bytes", None)
            st.rerun()
    with col2:
        st.caption("Uploaded product image")

    st.image(image, caption="Your product photo", use_container_width=True)


# ---------------------------------------------------------------------------
# UI component: Listing results
# ---------------------------------------------------------------------------

def render_listing_results(listing: dict, generated_at: float):
    """Display the generated listing in a polished card layout.

    Args:
        listing: The listing dictionary from generate_product_listing().
        generated_at: Unix timestamp of when the listing was generated.
    """
    # ---- Product name and suggested price row ----
    name_col, price_col = st.columns([3, 1])

    with name_col:
        st.markdown(
            f'<div class="card-label">Product Title</div>'
            f'<div class="card-title">{listing.get("product_name", "—")}</div>',
            unsafe_allow_html=True,
        )

    with price_col:
        st.markdown(
            f'<div class="price-label">Suggested Price</div>'
            f'<div class="price-display">{listing.get("suggested_price", "—")}</div>',
            unsafe_allow_html=True,
        )

    # Price note
    if listing.get("suggested_price_note"):
        st.markdown(
            f'<div class="note-text">{listing["suggested_price_note"]}</div>',
            unsafe_allow_html=True,
        )

    st.markdown("")

    # ---- Short description ----
    st.markdown('<div class="listing-card fade-in">', unsafe_allow_html=True)
    st.markdown('<div class="card-label">Short Description</div>', unsafe_allow_html=True)
    st.markdown(
        f'<div class="card-text">{listing.get("short_description", "")}</div>',
        unsafe_allow_html=True,
    )

    copy_short = st.button(
        "📋 Copy",
        key="copy_short_desc",
        type="secondary",
        use_container_width=True,
    )
    if copy_short:
        _copy_to_clipboard(listing.get("short_description", ""))
    st.markdown("</div>", unsafe_allow_html=True)

    # ---- Detailed description ----
    st.markdown('<div class="listing-card fade-in">', unsafe_allow_html=True)
    st.markdown('<div class="card-label">Detailed Description</div>', unsafe_allow_html=True)
    st.markdown(
        f'<div class="card-text">{listing.get("detailed_description", "")}</div>',
        unsafe_allow_html=True,
    )

    copy_detailed = st.button(
        "📋 Copy",
        key="copy_detailed_desc",
        type="secondary",
        use_container_width=True,
    )
    if copy_detailed:
        _copy_to_clipboard(listing.get("detailed_description", ""))
    st.markdown("</div>", unsafe_allow_html=True)

    # ---- Category ----
    st.markdown('<div class="listing-card fade-in">', unsafe_allow_html=True)
    st.markdown('<div class="card-label">Category</div>', unsafe_allow_html=True)
    category_text = listing.get("category", "")
    st.markdown(f'<div class="card-title">{category_text}</div>', unsafe_allow_html=True)

    copy_category = st.button(
        "📋 Copy",
        key="copy_category",
        type="secondary",
        use_container_width=True,
    )
    if copy_category:
        _copy_to_clipboard(category_text)
    st.markdown("</div>", unsafe_allow_html=True)

    # ---- Key features ----
    st.markdown('<div class="listing-card fade-in">', unsafe_allow_html=True)
    st.markdown('<div class="card-label">Key Features</div>', unsafe_allow_html=True)

    features = listing.get("key_features", [])
    if features:
        features_html = " ".join(
            f'<span class="feature-tag">{f}</span>' for f in features
        )
        st.markdown(features_html, unsafe_allow_html=True)
    else:
        st.markdown('<div class="card-text" style="color:#94A3B8;">No features identified.</div>',
                    unsafe_allow_html=True)

    copy_features = st.button(
        "📋 Copy all features",
        key="copy_features",
        type="secondary",
        use_container_width=True,
    )
    if copy_features:
        _copy_to_clipboard("\n".join(f"• {f}" for f in features))
    st.markdown("</div>", unsafe_allow_html=True)

    # ---- Keywords / tags ----
    st.markdown('<div class="listing-card fade-in">', unsafe_allow_html=True)
    st.markdown('<div class="card-label">Search Keywords & Tags</div>', unsafe_allow_html=True)

    keywords = listing.get("keywords", "")
    if keywords:
        kw_list = [k.strip() for k in keywords.split(",") if k.strip()]
        chips_html = " ".join(
            f'<span class="keyword-chip">{k}</span>' for k in kw_list
        )
        st.markdown(chips_html, unsafe_allow_html=True)
    else:
        st.markdown('<div class="card-text" style="color:#94A3B8;">No keywords identified.</div>',
                    unsafe_allow_html=True)

    copy_keywords = st.button(
        "📋 Copy keywords",
        key="copy_keywords",
        type="secondary",
        use_container_width=True,
    )
    if copy_keywords:
        _copy_to_clipboard(keywords)
    st.markdown("</div>", unsafe_allow_html=True)

    # ---- Editable fields ----
    st.markdown('<div class="listing-card fade-in">', unsafe_allow_html=True)
    st.markdown('<div class="card-label">Edit Listing</div>', unsafe_allow_html=True)
    st.caption("Tweak any field before copying or downloading.")

    edited_name = st.text_input(
        "Product Name",
        value=listing.get("product_name", ""),
        key="edit_name",
        label_visibility="collapsed",
    )
    edited_short = st.text_area(
        "Short Description",
        value=listing.get("short_description", ""),
        key="edit_short",
        height=80,
        label_visibility="collapsed",
    )
    edited_detailed = st.text_area(
        "Detailed Description",
        value=listing.get("detailed_description", ""),
        key="edit_detailed",
        height=130,
        label_visibility="collapsed",
    )
    edited_category = st.text_input(
        "Category",
        value=listing.get("category", ""),
        key="edit_category",
        label_visibility="collapsed",
    )
    edited_price = st.text_input(
        "Suggested Price",
        value=listing.get("suggested_price", ""),
        key="edit_price",
        label_visibility="collapsed",
    )
    st.markdown("</div>", unsafe_allow_html=True)

    # ---- Copy full listing + Download ----
    st.markdown('<div class="listing-card fade-in" style="border: 2px solid var(--primary); border-radius: var(--radius);">',
                unsafe_allow_html=True)
    st.markdown('<div class="card-label" style="color: var(--primary);">Export</div>', unsafe_allow_html=True)

    col_copy, col_download = st.columns(2)

    with col_copy:
        if st.button(
            "📋 Copy Full Listing",
            key="copy_full",
            type="secondary",
            use_container_width=True,
        ):
            export_text = build_export_text({
                "product_name": edited_name or listing.get("product_name", ""),
                "short_description": edited_short or listing.get("short_description", ""),
                "detailed_description": edited_detailed or listing.get("detailed_description", ""),
                "category": edited_category or listing.get("category", ""),
                "key_features": listing.get("key_features", []),
                "keywords": listing.get("keywords", ""),
                "suggested_price": edited_price or listing.get("suggested_price", ""),
                "suggested_price_note": listing.get("suggested_price_note", ""),
            })
            _copy_to_clipboard(export_text)

    with col_download:
        # Build the export text with edited values
        export_text = build_export_text({
            "product_name": edited_name or listing.get("product_name", ""),
            "short_description": edited_short or listing.get("short_description", ""),
            "detailed_description": edited_detailed or listing.get("detailed_description", ""),
            "category": edited_category or listing.get("category", ""),
            "key_features": listing.get("key_features", []),
            "keywords": listing.get("keywords", ""),
            "suggested_price": edited_price or listing.get("suggested_price", ""),
            "suggested_price_note": listing.get("suggested_price_note", ""),
        })
        st.download_button(
            label="⬇ Download as TXT",
            data=export_text,
            file_name="product_listing.txt",
            mime="text/plain",
            use_container_width=True,
        )

    st.markdown("</div>", unsafe_allow_html=True)

    # Timestamp
    st.caption(f"Generated at {time.strftime('%H:%M:%S', time.localtime(generated_at))}")


# ---------------------------------------------------------------------------
# UI component: Empty state (no listing yet)
# ---------------------------------------------------------------------------

def render_empty_state():
    """Show a friendly empty state when no listing has been generated yet."""
    st.markdown(
        """
<div class="empty-state">
    <div class="empty-state-icon">📸</div>
    <div class="empty-state-text">Upload a product photo and click <strong>Generate Listing</strong> to get started.</div>
</div>
""",
        unsafe_allow_html=True,
    )


# ---------------------------------------------------------------------------
# Copy-to-clipboard helper (uses the clipboard.js approach via Streamlit)
# ---------------------------------------------------------------------------

def _copy_to_clipboard(text: str) -> None:
    """Copy text to the user's clipboard and show a brief toast notification."""
    if not text:
        return

    # Use JavaScript to write to clipboard, injected via Streamlit's eval
    js_code = f"""
    (function() {{
        const text = {repr(text)};
        if (navigator.clipboard && navigator.clipboard.writeText) {{
            navigator.clipboard.writeText(text).then(function() {{
                showToast('Copied to clipboard!');
            }}).catch(function() {{
                fallbackCopy(text);
            }});
        }} else {{
            fallbackCopy(text);
        }}

        function fallbackCopy(text) {{
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            try {{
                document.execCommand('copy');
                showToast('Copied to clipboard!');
            }} catch(e) {{
                showToast('Could not copy');
            }}
            document.body.removeChild(textarea);
        }}

        function showToast(msg) {{
            const existing = document.querySelector('.success-toast');
            if (existing) existing.remove();
            const toast = document.createElement('div');
            toast.className = 'success-toast';
            toast.textContent = msg;
            document.body.appendChild(toast);
            setTimeout(function() {{
                if (toast.parentNode) toast.remove();
            }}, 2000);
        }}
    }})();
"""
    st.components.v1.html(js_code, height=0)


# ---------------------------------------------------------------------------
# API key check and configuration banner
# ---------------------------------------------------------------------------

def check_api_configuration():
    """Check whether the Gemini API key is configured and store the result in session state."""
    configured, _ = check_configuration()
    st.session_state._api_configured = configured


# ---------------------------------------------------------------------------
# Main application
# ---------------------------------------------------------------------------

def main():
    """Main entry point for the SmartListing AI Streamlit app."""
    inject_css()

    # Check API configuration early (so the sidebar shows accurate status)
    check_api_configuration()

    # ---- Sidebar ----
    render_sidebar()

    # ---- Main content area ----
    st.title("🏪 SmartListing AI")
    st.caption("Upload a product photo and generate a professional listing in seconds.")

    # ---- Upload section ----
    st.markdown('<div class="listing-card">', unsafe_allow_html=True)
    st.markdown('<div class="card-label">Step 1 — Upload Product Photo</div>', unsafe_allow_html=True)

    # Render the upload area
    uploaded_image = render_upload_section()

    # Show preview if an image is loaded
    if st.session_state.get("uploaded_image") is not None:
        render_image_preview()

    st.markdown("</div>", unsafe_allow_html=True)

    # ---- Generate button ----
    can_generate = (
        st.session_state.get("uploaded_image") is not None
        and st.session_state.get("_api_configured", False)
    )

    if not can_generate:
        if st.session_state.get("uploaded_image") is None:
            st.info("👆 Upload a product photo to begin.")
        elif not st.session_state.get("_api_configured", False):
            st.info(
                "🔑 Please configure your Gemini API key in the `.env` file to enable AI features."
            )

    # The generate button is shown only when an image is uploaded.
    # If the API is not configured, we still show the button but it will
    # produce a helpful error when clicked (rather than hiding it, which
    # would be confusing after uploading).
    generate_disabled = st.session_state.get("uploaded_image") is None

    if st.button(
        "✨ Generate Listing",
        type="primary",
        use_container_width=True,
        disabled=generate_disabled,
    ):
        # Start generation
        image_bytes = st.session_state.get("image_bytes")
        if image_bytes is None:
            st.error("No image data available. Please upload an image first.")
            st.rerun()

        # Convert bytes back to a Pillow Image for Gemini
        image = Image.open(io.BytesIO(image_bytes))

        # Show a loading indicator
        with st.spinner("Analyzing your product image with AI..."):
            try:
                listing = generate_product_listing(image)
                generated_at = time.time()

                # Store results in session state
                st.session_state.listing_generated = True
                st.session_state.listing_data = listing
                st.session_state.generated_at = generated_at

                st.rerun()

            except ValueError as exc:
                # API key / configuration error
                st.error(f"Configuration error: {exc}")
                st.info(
                    "Add your Gemini API key to the `.env` file. "
                    "See the README or sidebar for setup instructions."
                )
            except RuntimeError as exc:
                # API call failed
                st.error(f"AI generation failed: {exc}")
                st.info(
                    "The Gemini API could not process your request. "
                    "Check your API key and internet connection, then try again."
                )
            except Exception as exc:
                # Unexpected error — don't crash the app
                st.error(f"An unexpected error occurred: {exc}")
                st.info("Please try again. If the problem persists, check the console for details.")

    # ---- Results section ----
    if st.session_state.get("listing_generated", False):
        listing = st.session_state.get("listing_data", {})
        generated_at = st.session_state.get("generated_at", time.time())

        st.markdown("")
        st.markdown('<div class="listing-card">', unsafe_allow_html=True)
        st.markdown('<div class="card-label">Step 2 — Your Product Listing</div>',
                    unsafe_allow_html=True)
        st.markdown('</div>', unsafe_allow_html=True)

        render_listing_results(listing, generated_at)

    else:
        # No listing generated yet — show empty state
        render_empty_state()

    # ---- Footer ----
    st.markdown("")
    st.markdown("---")
    st.caption(
        "SmartListing AI uses Google Gemini to analyze product images. "
        "Suggested prices are estimates only. Always review and adjust generated content before publishing."
    )


if __name__ == "__main__":
    main()
