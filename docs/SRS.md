# Pixlist — Software Requirements Specification (SRS)

> College main project documentation. Describes the system **as built** in this repository.
> Companion docs: [Design](DESIGN.md) · [Testing](TESTING.md) · [Report](REPORT.md) · [Viva Q&A](VIVA_QA.md)

---

## 1. Introduction

### 1.1 Purpose
Pixlist is a web application that converts one or more product photos into a complete, editable, marketplace-ready listing. This SRS defines the functional and non-functional requirements implemented in the current build, for use in project review and examination.

### 1.2 Scope
Pixlist assists individual sellers, students, and small home businesses who sell secondhand/resale items on marketplaces (e.g., Facebook Marketplace, Vinted, eBay). The seller uploads photos, optionally adds facts a photo cannot show (condition, brand, model, technical specs), and receives a structured draft: title, short description, detailed description, category, key features, search keywords, and a labelled AI price estimate with an explanatory note. Every field is editable; the result exports as plain text for any marketplace. A Listing Health Check scores the draft and suggests concrete improvements.

Out of scope for this build: user accounts, persistent database storage, automatic publishing to marketplaces, live price research, and payments.

### 1.3 Definitions
- **Listing** — the structured set of fields defined in §3.2.
- **Seller details** — optional facts entered by the seller (condition, specs, …) sent to the AI as authoritative grounding.
- **Health Check** — deterministic scoring of a draft (0–100) described in [DESIGN.md](DESIGN.md#6-listing-health-check-algorithm).

### 1.4 References
- Google Gemini API documentation (vision models)
- FastAPI, React, Vite, Tailwind CSS project documentation

---

## 2. Overall Description

### 2.1 Product perspective
Pixlist is a three-part system: a React + TypeScript single-page frontend, a FastAPI (Python) backend, and the Google Gemini vision model accessed through the backend. The browser never holds the AI API key; the backend reads it from a server-side `.env` file.

### 2.2 User classes
| User | Characteristics | Primary tasks |
|---|---|---|
| Seller (primary) | Individual/student/small business; non-technical | Upload photos, add known details, review/edit draft, export |
| Buyer (indirect) | Marketplace shopper | Benefits from more complete, searchable listings (no direct system use) |

### 2.3 Operating environment
- Frontend: modern desktop/mobile browser; served by Vite (dev) or static preview/build.
- Backend: Python 3.10+ with FastAPI/Uvicorn; must run on the same host/network as the browser for local demos (default `localhost:8000`; LAN origins on ports 5173/3000 are also accepted by CORS rules).
- External dependency: Google Gemini API (internet + valid API key required for generation).

### 2.4 Design and implementation constraints
- AI model must accept image input; model name is configurable (`GEMINI_MODEL`).
- Price output is an AI estimate only — the system must never present it as verified market data.
- No user accounts or database in this build; drafts live in browser session memory only.
- Uploads limited to JPG/JPEG/PNG, max 10 MB per photo, max 5 photos (constraints enforced on both client and server).

### 2.5 Assumptions
- The seller tells the truth in the details form; the AI treats those values as authoritative.
- Photos show the actual item for sale.
- A single seller uses the app per browser session (local demo deployment).

---

## 3. Functional Requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | Upload 1–5 product photos (JPG/PNG, ≤10 MB each) via file picker or drag-and-drop, with client-side type/size validation and friendly errors. | High |
| FR-2 | Manage photos before generation: view thumbnails, remove any photo, add more (up to 5), and promote any photo to main/cover (first photo). | High |
| FR-3 | Optionally enter seller-provided details: product type (incl. Auto-detect), condition (dropdown), age, brand, model, colour, size/material/dimensions as relevant, and free-text other details. Only non-empty values are sent. | High |
| FR-4 | For computing devices (Electronics type, or Auto-detect), offer spec dropdowns: **RAM** (2 GB–64 GB or more), **storage size** (128 GB–2 TB or more) and **storage type** (SSD/HDD), plus CPU and GPU "Don't know / Yes" selectors that reveal model text boxes when "Yes" is chosen. | High |
| FR-5 | Generate a listing from the photos + details via `POST /generate`; the first photo is the main view and additional photos supply extra angles/details. | High |
| FR-6 | Returned listing must contain: product title, short description, detailed description, category, key features (3–6), keywords, suggested price, and a pricing note. | High |
| FR-7 | Grounding: the AI must describe only visible traits or seller-provided facts; it must not invent brand, specs, condition, or accessories, and must not claim live market research. When key value drivers are unknown, price must be a range with missing facts named in the note. | High |
| FR-8 | Edit every listing field; a live marketplace-style preview updates as the seller types. Single-field copy buttons and per-field feature/tag editors are provided. | High |
| FR-9 | Listing Health Check: score the (possibly edited) draft 0–100 across completeness, specificity, and keyword coverage; list each problem with a concrete fix; recompute live on every edit. | High |
| FR-10 | Show a pricing-basis panel stating which seller details the estimate is grounded in and which key details are still missing (never presented as a confidence/market score). | Medium |
| FR-11 | Export: copy the full listing to clipboard or download as a `.txt` file reflecting the seller's edits; nothing is published automatically. | High |
| FR-12 | Session history: keep generated drafts (with photos/details) in memory for the browser session; reopening a draft restores photos, details, and listing for further editing/regeneration. History capped at 8 entries. | Medium |
| FR-13 | Status reporting: backend connectivity + Gemini readiness (model name, limits, currency) from `GET /config`; generation failures surface clear error states and preserve the previous draft. | Medium |

### 3.1 Use cases (summary)
1. **Create listing** — upload photos (+optional details/specs) → generate → review/edit → export.
2. **Improve draft quality** — read Health Check issues → apply suggested fixes → score rises.
3. **Reuse a draft** — open from session history → edit or regenerate.

### 3.2 Listing data (response of `POST /generate`)
`product_name`, `short_description`, `detailed_description`, `category`, `key_features[]`, `keywords`, `suggested_price`, `suggested_price_note`, plus `export_text` and `generated_at` at the envelope level.

---

## 4. Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-1 | Usability | A first-time seller completes upload→generate→export without documentation; empty/error states explain the next action. |
| NFR-2 | Performance | Generation latency bounded by the AI API (backend timeout handling, non-blocking execution so `/health` stays responsive during generation). Image caps (5 × 10 MB) bound payload size. |
| NFR-3 | Security | API key exists only in the backend server environment (`.env`, git-ignored); `/config` never returns the key. No credentials, cookies, or accounts are stored. Drafts/photos are held only in browser session memory. |
| NFR-4 | Reliability | Invalid images rejected with HTTP 400 and a specific message; Gemini/config failures return HTTP 502/500 JSON (never HTML tracebacks); a failed regeneration preserves the previous draft. |
| NFR-5 | Portability | Runs on Windows/Linux/macOS with Python 3.10+ and Node 18+; frontend is a static build; backend is a single FastAPI app. |
| NFR-6 | Maintainability | Layered modules (UI components / `details.ts` helpers / `api.ts` client / FastAPI routes / `gemini_client.py` / `utils.py`), deterministic unit tests runnable without network (see [TESTING.md](TESTING.md)). |

---

## 5. External Interfaces

### 5.1 User interface
Single-page app, three views (Overview dashboard, Create-listing studio, History). Studio flow: 01 Upload → 02 Generate (photo + details) → 03 Refine (live preview + editor + Health Check) → 04 Export.

### 5.2 API interface

| Endpoint | Method | Description |
|---|---|---|
| `/health` | GET | Backend liveness `{status, service, timestamp}` |
| `/config` | GET | `{geminiConfigured, geminiModel, message, maxUploadSizeMb, allowedExtensions, currency}` |
| `/generate` | POST multipart | `files` (repeated, 1–5 photos; legacy `file` also accepted) + optional `details` (≤2000 chars). Returns `{listing, export_text, generated_at}` |

### 5.3 Software interfaces
Google Gemini API via the `google-genai` Python SDK (`generate_content`, image parts + text prompt, temperature 0.45). Environment: `GEMINI_API_KEY`, `GEMINI_MODEL`, `DEFAULT_CURRENCY` (see `.env.example`).
