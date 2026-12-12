"""
Pixlist - FastAPI Backend

REST API for the React frontend.
Reuses the existing gemini_client.py and utils.py for AI + image handling.

Endpoints:
    GET  /health       - backend liveness
    GET  /config       - API configuration status (key configured? model? error?)
    POST /generate     - upload one or more product photos (multipart `files`,
                         up to 5; legacy single `file` also accepted), optionally
                         with seller details, and generate a listing via Gemini
"""

from __future__ import annotations

import io
import os
import time
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from functools import partial

from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from google import genai
from PIL import Image

from gemini_client import (
    check_configuration,
    detect_product_type,
    generate_product_listing,
)
from utils import (
    MAX_FILE_SIZE_MB,
    ALLOWED_EXTENSIONS,
    build_export_text,
    is_allowed_file,
    image_to_bytes,
    load_image,
    validate_image,
)

# Sellers may add a few angles of the same item; cap keeps payloads sane.
MAX_IMAGES = 5

# ---------------------------------------------------------------------------
# Load environment + app setup
# ---------------------------------------------------------------------------

load_dotenv()

app = FastAPI(
    title="Pixlist API",
    description="Backend for the Pixlist product listing assistant.",
    version="1.0.0",
)

# Allow a small set of origins for local frontend development.
# tightened in production; for now this enables localhost Vite dev.
from fastapi.middleware.cors import CORSMiddleware

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

# The dev machine's LAN address can change between sessions (DHCP), so accept
# any private-network origin on the ports the frontend is served from instead
# of pinning one IPv4 address. Required for the LAN demo to reach /generate.
ALLOWED_ORIGIN_REGEX = (
    r"^http://(?:192\.168|10|172\.(?:1[6-9]|2\d|3[01]))"
    r"(?:\.\d{1,3}){2}:(?:5173|3000)$"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=ALLOWED_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict[str, Any]:
    """Liveness endpoint for the frontend and orchestrators."""
    return {
        "status": "ok",
        "service": "pixlist-backend",
        "timestamp": time.time(),
    }


def _configured_currency() -> str:
    """Return the seller's configured currency code, falling back to USD."""
    currency = os.getenv("DEFAULT_CURRENCY", "USD").strip().upper()
    if not currency.isalpha() or len(currency) > 8:
        return "USD"
    return currency


@app.get("/config")
async def config() -> dict[str, Any]:
    """Return backend configuration and API readiness status.

    Does not expose the API key. Only returns whether the Gemini client
    can be configured, the configured model name, and any error message.
    """
    configured, message = check_configuration()
    model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"

    return {
        "geminiConfigured": configured,
        "geminiModel": model_name,
        "message": message if not configured else "Gemini API is configured and ready.",
        "maxUploadSizeMb": MAX_FILE_SIZE_MB,
        "allowedExtensions": sorted(ALLOWED_EXTENSIONS),
        # Additive, backwards-compatible: lets the UI label estimates with the
        # currency the generator actually uses.
        "currency": _configured_currency(),
    }


async def _validated_images(uploads: list[UploadFile]) -> list[Image.Image]:
    """Validate uploaded photos (count, type, size, decodability) -> PIL images."""
    if len(uploads) > MAX_IMAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Too many photos. Maximum is {MAX_IMAGES} per listing.",
        )

    images: list[Image.Image] = []
    for upload in uploads:
        filename = getattr(upload, "filename", "") or ""
        if not is_allowed_file(filename):
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Unsupported file type in '{filename}'. Please upload JPG, "
                    f"JPEG, or PNG images (max {MAX_FILE_SIZE_MB} MB each)."
                ),
            )

        contents = await upload.read()
        if len(contents) > MAX_FILE_SIZE_MB * 1024 * 1024:
            raise HTTPException(
                status_code=400,
                detail=f"File '{filename}' is too large. Maximum size is {MAX_FILE_SIZE_MB} MB.",
            )
        if len(contents) == 0:
            raise HTTPException(
                status_code=400,
                detail=f"The uploaded file '{filename}' appears to be empty.",
            )

        # Verify, then re-open for processing (verify() leaves the PIL image
        # unusable, so reload from bytes).
        try:
            probe = Image.open(io.BytesIO(contents))
            probe.verify()
            decoded = Image.open(io.BytesIO(contents))
            decoded.load()
        except Exception:
            raise HTTPException(
                status_code=400,
                detail=f"Could not decode '{filename}'. Please upload a valid JPG or PNG image.",
            )
        images.append(decoded)
    return images


@app.post("/detect")
async def detect(
    file: UploadFile | None = File(None),
    files: list[UploadFile] | None = File(None),
) -> JSONResponse:
    """First pass: classify the main product in the photo(s).

    Assistive only — the frontend uses the result to pick sensible detail
    fields (e.g. computing specs for a laptop). Returns {"detected": "<key>"}.
    """
    uploads: list[UploadFile] = []
    if file is not None and (getattr(file, "filename", "") or ""):
        uploads.append(file)
    uploads.extend(files or [])
    if not uploads:
        raise HTTPException(status_code=400, detail="No file uploaded.")

    images = await _validated_images(uploads)
    try:
        detected = await run_in_threadpool(detect_product_type, images)
    except ValueError as exc:
        raise HTTPException(status_code=502, detail=f"Configuration error: {exc}") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=f"AI detection failed: {exc}") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {exc}") from exc

    return JSONResponse(content={"detected": detected})


@app.post("/generate")
async def generate(
    file: UploadFile | None = File(None),
    files: list[UploadFile] | None = File(None),
    details: str | None = Form(None),
    currency: str | None = Form(None),
) -> JSONResponse:
    """Accept one or more product photos and generate a product listing.

    Photos arrive as repeated `files` form fields (up to MAX_IMAGES); the
    legacy single `file` field still works and is treated as the main photo.
    Each image is validated (extension, size, PIL verify) and then sent to
    Gemini via the existing gemini_client. The response is returned as JSON.

    An optional `details` form field carries seller-provided specifications
    (condition, model, RAM/storage, age, etc.) that a photo cannot show. When
    present they are included in the prompt so the copy and price estimate are
    grounded in what the seller actually knows. Calls without `details` keep
    working exactly as before.

    Raises HTTP 400 for invalid uploads and HTTP 502/500 for Gemini failures.
    """
    # --- Validation ---
    # Merge the legacy single `file` field with the multi-photo `files` list.
    uploads: list[UploadFile] = []
    if file is not None and (getattr(file, "filename", "") or ""):
        uploads.append(file)
    uploads.extend(files or [])

    if not uploads:
        raise HTTPException(status_code=400, detail="No file uploaded.")
    images = await _validated_images(uploads)

    # Seller-provided details are optional. Cap the length so a very long
    # paste cannot dominate the prompt.
    details_text = (details or "").strip()[:2000]

    # --- Generation ---

    try:
        # The Gemini SDK call is blocking. Run it in a threadpool so /health and
        # /config stay responsive while a generation is in flight.
        listing = await run_in_threadpool(
            partial(
                generate_product_listing,
                images,
                None,
                details_text,
                currency=currency,
            )
        )
    except ValueError as exc:
        # Configuration / API key issue
        raise HTTPException(status_code=502, detail=f"Configuration error: {exc}") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=f"AI generation failed: {exc}") from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"An unexpected error occurred: {exc}",
        ) from exc

    if not listing:
        raise HTTPException(status_code=502, detail="Gemini returned an empty response.")

    # Build a plain-text export string for download
    export_text = build_export_text(listing)

    return JSONResponse(
        content={
            "listing": listing,
            "export_text": export_text,
            "generated_at": time.time(),
        }
    )


@app.exception_handler(Exception)
async def generic_exception_handler(request, exc: Exception):
    """Catch-all handler so unexpected errors return JSON instead of HTML traces."""
    status = 500
    detail = f"An unexpected error occurred: {exc}"
    return JSONResponse(
        status_code=status,
        content={"detail": detail},
    )
