# Pixlist

Pixlist turns a product photo into a complete, editable listing — title, short and long
descriptions, category, key features, keywords, and a suggested price — using Google
Gemini's vision model.

It is a small full-stack app:

- **Frontend** (`frontend/`) — React + TypeScript + Vite.
- **Backend** (`backend/`) — FastAPI, calls Gemini and returns the listing.
- **Shared core** — `gemini_client.py` and `utils.py` hold the AI call and image/text helpers.

## Features

- Upload up to 5 product photos (JPG, JPEG, PNG; max 10 MB each) — extra angles improve accuracy.
- Generate a full listing with Gemini.
- Listing Health Check: scores the draft (0–100) on completeness, specificity, and keywords, with a concrete fix for each issue — updates live as you edit.
- Computing-spec dropdowns for laptops/phones/tablets/computers: RAM (2 GB–64 GB+), storage size (128 GB–2 TB+) + SSD/HDD, CPU/GPU yes→type — these sharpen copy and the price estimate.
- Edit any field before exporting.
- Copy a single field or the whole listing.
- Download the listing as a `.txt` file.
- Revisit past generations in History.

## Project structure

```
pixlist/
├── frontend/                  # React + Vite UI
│   ├── src/
│   ├── public/
│   └── package.json
├── backend/                   # FastAPI server
│   ├── app/main.py
│   ├── run.py
│   └── requirements.txt
├── gemini_client.py           # Gemini integration (shared)
├── utils.py                   # Image + text helpers (shared)
├── app.py                     # Legacy Streamlit UI (reference only)
├── requirements.txt           # Shared Python deps
├── .env.example               # Environment template (copy to .env)
└── README.md
```

## Requirements

- Python 3.10+
- Node.js 18+
- A Google Gemini API key

## Setup

### 1. Get a Gemini API key

1. Go to [Google AI Studio](https://aistudio.google.com/apikey).
2. Sign in and create an API key.
3. Copy it.

### 2. Backend

From the project root:

```bash
# Create a virtual environment (once)
python -m venv backend/.venv

# Install dependencies
backend/.venv/Scripts/pip install -r backend/requirements.txt   # Windows
# backend/.venv/bin/pip install -r backend/requirements.txt     # macOS / Linux
```

Create your `.env` from the template:

```bash
copy .env.example .env      # Windows
# cp .env.example .env      # macOS / Linux
```

Open `.env` and paste your key:

```ini
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
DEFAULT_CURRENCY=INR
```

Start the backend (run from the project root so `.env` is found):

```bash
backend/.venv/Scripts/python backend/run.py   # Windows
# backend/.venv/bin/python backend/run.py     # macOS / Linux
```

The API listens on <http://localhost:8000> (interactive docs at `/docs`).

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>.

The frontend calls the backend on port 8000 of the same host automatically. To point
it somewhere else, set `VITE_API_BASE_URL` before starting Vite.

## Environment variables

| Variable           | Required | Default                 | Description                                                          |
|--------------------|----------|-------------------------|----------------------------------------------------------------------|
| `GEMINI_API_KEY`   | Yes      | —                       | Your Gemini API key. Never commit it.                                |
| `GEMINI_MODEL`     | No       | `gemini-3.5-flash-lite` | Model used for generation. Must accept image input.                  |
| `DEFAULT_CURRENCY` | No       | `USD`                   | Currency used for AI price estimates. Falls back to `USD` if unset or invalid. |

If the key is missing, the app still runs, but generation is disabled and the UI reports
that the AI is not configured.

## Notes

- The suggested price is an estimate only. Adjust it for your own costs, fees, and market.
- Gemini only describes what is visible or reasonably inferable from the photo.
- Never commit `.env`. Share `.env.example` instead.

## Project documentation & tests

College main-project documentation lives in [`docs/`](docs/):

- [`docs/SRS.md`](docs/SRS.md) — software requirements (functional/non-functional)
- [`docs/DESIGN.md`](docs/DESIGN.md) — architecture, modules, API contract, Health Check algorithm
- [`docs/TESTING.md`](docs/TESTING.md) — test strategy, cases, results, defects found & fixed
- [`docs/REPORT.md`](docs/REPORT.md) — full report draft (fill the title-page block at the top)
- [`docs/VIVA_QA.md`](docs/VIVA_QA.md) — review/viva questions with model answers

Deterministic unit tests (no network/key needed):

```bash
node tests/healthCheck.test.mjs   # Health Check scoring
node tests/details.test.mjs       # seller-details handling
backend/.venv/Scripts/python.exe tests/parser.test.py   # prompt + parser (Windows)
```

## Troubleshooting

- **"AI not configured"** — `GEMINI_API_KEY` is empty. Add it to `.env` and restart the backend.
- **"Configuration error" / 502** — the key is invalid, or `GEMINI_MODEL` is not a valid
  image-capable model.
- **"Could not reach the backend"** — the FastAPI server is not running on port 8000.
- **Image upload fails** — use a JPG/PNG under 10 MB.

## License

Provided as-is for personal and commercial use.
