"""
Convenience launcher for the Pixlist backend.

Usage:
    python backend/run.py

This ensures the project root is on sys.path so that `gemini_client` and
`utils` (which live in the project root alongside `backend/`) can be
imported by `backend/app/main.py`.
"""

from __future__ import annotations

import os
import sys


def _ensure_root_on_path() -> None:
    """Insert the project root at the front of sys.path if it isn't there."""
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    if root not in sys.path:
        sys.path.insert(0, root)


def main() -> None:
    _ensure_root_on_path()

    # Defer uvicorn import so a missing dependency fails with a clear message.
    try:
        import uvicorn
    except ImportError as exc:
        print(
            "FastAPI/Uvicorn not installed.\n"
            "Install the backend deps first:\n"
            "    pip install -r backend/requirements.txt\n"
        )
        raise SystemExit(1) from exc

    print("Starting Pixlist backend on http://localhost:8000")
    print("API docs: http://localhost:8000/docs")
    # Run from the project root so 'backend.app.main:app' resolves correctly.
    # The project root is already on sys.path via _ensure_root_on_path().
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=8000, reload=False, root_path="")


if __name__ == "__main__":
    main()
