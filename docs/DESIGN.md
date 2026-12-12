# Pixlist — System Design

> College main project documentation. Companion docs: [SRS](SRS.md) · [Testing](TESTING.md) · [Report](REPORT.md)

---

## 1. Architecture Overview

Pixlist is a three-tier web system. The browser presentation tier never talks to the AI provider directly; all AI traffic goes through the backend, which owns the API key.

```mermaid
flowchart LR
    subgraph Browser["Browser (React SPA)"]
        U[UploadZone<br/>1-5 photos]
        PD[ProductDetailsForm<br/>+ computing-spec dropdowns]
        HC[Health Check<br/>live scoring]
        LR[ListingResults<br/>live preview + editor + export]
        U --> PD --> LR
        LR -. scores draft .-> HC
    end
    subgraph Server["Backend host"]
        API[FastAPI app<br/>/health /config /generate]
        GC[gemini_client.py<br/>grounded prompt + parser]
        UT[utils.py<br/>image validation + export text]
        API --> GC
        API --> UT
    end
    Browser <-->|HTTP/JSON + multipart| API
    GC -->|google-genai SDK, image parts + prompt| GEM{{Google Gemini vision model}}
```

**Design decisions**
- **Server-side API key.** The Gemini key lives only in the backend `.env`. The frontend learns readiness via `/config`, never the key.
- **No database (by design).** Drafts, photos, and details live in browser session memory (history capped at 8). This keeps the demo private and zero-setup; persistence (accounts/`localStorage`) is listed as future work.
- **Structured text, not JSON mode.** The model is instructed to return labelled fields; a parser (`_parse_listing_response`) converts them to a dict. This keeps the prompt readable/auditable and the parser tolerant of blank lines and wrapped lines. (Switching to Gemini structured-output/JSON mode is a noted improvement.)
- **Deterministic Health Check in the browser.** Scoring runs client-side on the editable draft, so it updates instantly while the seller edits — no extra API call.

## 2. Module Description

### 2.1 Frontend (`frontend/src/`)
| Module | Responsibility |
|---|---|
| `App.tsx` | App shell, view routing (Overview/Studio/History), upload/generation state, session history, regeneration with previous-draft preservation |
| `components/UploadZone.tsx` | Multi-photo upload: picker + drag-drop, type/size validation, thumbnails (remove / make-main / add, max 5), cover preview + dimensions |
| `components/ProductDetails.tsx` | Optional details form: product type, condition dropdown, type-specific fields, **computing-spec dropdowns** (RAM, storage size/type, CPU/GPU yes→type box) |
| `details.ts` | Field metadata, options lists, `fieldsForType`, `buildDetailsText` (seller facts → prompt text), `detailStatus`/`estimateBasis` (pricing-basis panel data), type inference from category |
| `components/GenerationPanel.tsx` | Stepper/status panel hosting photo + details + Generate action |
| `components/ListingResults.tsx` | Live preview card (with photo switcher), editable fields, features/tags editors, pricing-basis panel, **Health Check panel**, copy/download export |
| `healthCheck.ts` | Pure scoring engine (§6) — no I/O, unit-tested |
| `api.ts` | Typed HTTP client: `/health`, `/config`, `/generate` (multipart `files[]`), snake_case→camelCase normalisation, timeouts/error mapping |
| `components/Dashboard.tsx`, `History.tsx`, `Sidebar.tsx`, `Toast.tsx` | Overview stats + recent drafts, history grid, navigation, toast notifications |

### 2.2 Backend (`backend/`, root helpers)
| Module | Responsibility |
|---|---|
| `backend/app/main.py` | FastAPI app: CORS (localhost + private-LAN dev origins), `/health`, `/config`, `/generate` (merge legacy `file` + `files[]`, cap 5, per-file validation, threadpool execution, JSON error handlers) |
| `gemini_client.py` | Gemini call (1..n image parts + grounded prompt), multi-photo instruction, structured-response parser, configuration check |
| `utils.py` | Allowed extensions/MIME, 10 MB limit, image validation/bytes conversion, plain-text export builder |
| `backend/run.py` | Launcher ensuring the project root is on `sys.path` (shared root modules import correctly) |

> `app.py` at the repo root is the legacy Streamlit prototype, kept for reference only; the React+FastAPI app is the product.

## 3. Data Flow (Level 1 DFD, textual)

1. Seller drops/selects 1–5 photos → browser validates type/size → thumbnails shown.
2. Seller optionally enters details/specs → `buildDetailsText` serialises non-empty facts (incl. computing specs for Auto/Electronics).
3. `POST /generate` (multipart) → backend validates each photo (extension, ≤10 MB, PIL decode) → builds grounded prompt → Gemini vision call with all image parts.
4. Model returns labelled text → parser → listing dict → backend wraps `{listing, export_text, generated_at}`.
5. Browser normalises fields, renders live preview + editor; Health Check scores the draft client-side and re-scores on every edit.
6. Seller edits/copies/downloads `.txt`; draft (photos+details+listing) joins in-memory session history.

## 4. API Contract — `POST /generate`

**Request (multipart/form-data)**
- `files` — repeated image files, 1–5, JPG/JPEG/PNG, ≤10 MB each. (Legacy single `file` field also accepted, treated as the main photo.)
- `details` — optional seller facts, plain text, truncated to 2000 chars server-side.

**Response 200**
```json
{ "listing": { "product_name": "...", "short_description": "...", "detailed_description": "...",
  "category": "...", "key_features": ["..."], "keywords": "...",
  "suggested_price": "...", "suggested_price_note": "..." },
  "export_text": "...", "generated_at": 0.0 }
```

**Errors:** 400 invalid/missing/too-many/too-large/undecodable images; 502 configuration or Gemini failure; 500 unexpected (JSON `{detail}` in all cases).

## 5. Data Design

No server-side persistence. Core shapes (`frontend/src/types.ts`):

- `ProductListing` — the 8 listing fields above (`keyFeatures: string[]`, rest strings).
- `ProductDetails` — `productType` (`auto|electronics|clothing|furniture|home|other`) plus string fields: condition, age, brand, model, processor, gpu, ram, storage (composed as e.g. `"512 GB SSD"`), size, material, colour, dimensions, specs. Only non-empty values reach the prompt.
- `SessionListing` — one history entry: listing + `files[]` + `imageSrcs[]` preview URLs + details snapshot + timestamps. Held in React state; capped at 8.

## 6. Listing Health Check Algorithm

Pure function `evaluateListingHealth(draft, details?)` → `{score, grade, checks[], issues[]}`.
Score starts at 100; **fail −12, warn −5** (clamped 0–100). Grades: ≥90 Excellent, ≥75 Good, ≥55 Fair, else Needs work. `issues` = non-passing checks, failures first.

| # | Check | Pass | Warn | Fail |
|---|---|---|---|---|
| 1 | Title | 20–140 chars | <20 (too short) or >140 (may truncate) | empty |
| 2 | Short description | ≥40 chars | <40 (thin snippet) | empty |
| 3 | Full description | ≥120 chars | <120 (thin) | empty |
| 4 | Category | present | — | empty |
| 5 | Key features | 3–6 | 1–2, or >6 | 0 |
| 6 | Duplicate features | none | any repeats (case-insensitive) | — |
| 7 | Keywords | 5–10 | <5, or >10 (stuffing) | 0 |
| 8 | Duplicate keywords | none | any repeats | — |
| 9 | Price | present | — | empty |
| 10 | Pricing note | present | missing (estimate reads as firm) | — |
| 11 | Specificity (hype scan) | no filler phrases | "premium quality", "must-have", "elevate your", "unleash", "stunning", etc. found | — |
| 12 | Condition claims | none ungrounded | "like new"/"mint condition"/… used without a seller-provided condition | — |

Each warn/fail carries a concrete suggestion (e.g., "Add a known brand, model, size, or key trait… Never guess"). The checker measures *form* (completeness/specificity signals), not factual truth — see Limitations in [REPORT.md](REPORT.md#8-conclusion-and-future-work).

## 7. Prompt Design (grounding)

The generation prompt (`gemini_client.py:_build_listing_prompt`) encodes, in priority order: seller details are authoritative; describe the item, not the photo/background; never invent brand/model/specs/material/condition/accessories and never infer condition from appearance; at least half the feature bullets must be photo-visible traits (no echoing form fields as bullets); natural marketplace style without hype filler; pricing only from known facts, as a **range** when value drivers are missing, with `PRICE_NOTE` naming the unknowns and stating it is an AI estimate. With >1 photo, an appended instruction states photo 1 is the main view and the rest are angles of the same item.
