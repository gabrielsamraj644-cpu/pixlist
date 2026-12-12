# Pixlist — Testing Report

> Evidence from the actual test runs performed during development (12 Dec 2026 session).
> Companion docs: [SRS](SRS.md) · [Design](DESIGN.md) · [Report](REPORT.md)

---

## 1. Test Strategy

| Level | What | How | Needs network/API key? |
|---|---|---|---|
| Unit (frontend logic) | Health Check scoring; details serialisation | Node test scripts importing the real TS modules (`tests/*.test.mjs`) | No |
| Unit (backend logic) | Prompt builder rules; structured-response parser | Python script importing `gemini_client` (`tests/parser.test.py`) | No |
| API integration | `/health`, `/config`, `/generate` (single, multi, legacy) | FastAPI `TestClient` + live server | Yes (Gemini) |
| Browser E2E | Upload → details/dropdowns → generate → health panel → edit → export | Manual run in the in-app browser against preview + backend | Yes (Gemini) |
| Build/lint gate | TypeScript + Vite production build; oxlint | `npm run build`, `npm run lint` | No |

## 2. Test Environment
- OS: Windows (development machine)
- Frontend: Node v24.21.0, Vite preview serving the production build on port 5173
- Backend: Python 3.13 venv, FastAPI/Uvicorn on port 8000
- AI model (as configured in `.env`): `gemini-3.5-flash-lite`; currency `INR`

## 3. Unit Tests — Listing Health Check (`node tests/healthCheck.test.mjs`)
| ID | Test | Expected | Actual | Result |
|---|---|---|---|---|
| TC-H1 | Complete, specific listing (jacket sample) | Score ≥90, grade Excellent, no issues | 100, Excellent, issues=[] | ✅ Pass |
| TC-H2 | Empty title/description/category/price, hype copy, duplicate features+keywords | Score <55, fails first | 17, Needs work, first issue = title fail | ✅ Pass |
| TC-H3 | Hype phrases ("premium quality", "must-have") detected | specificity warning | flagged | ✅ Pass |
| TC-H4 | "like new" with seller condition provided | condition check passes | pass | ✅ Pass |
| TC-H5 | Same wording without seller condition | condition warning | warn | ✅ Pass |
| TC-H6 | Duplicate keywords / duplicate features | both flagged | flagged | ✅ Pass |
| TC-H7 | 11 keywords | stuffing warning | warn | ✅ Pass |

**Result: 12/12 assertions PASS.**

## 4. Unit Tests — Seller Details (`node tests/details.test.mjs`)
| ID | Test | Expected | Actual | Result |
|---|---|---|---|---|
| TC-D1 | Auto-detect type + computing specs filled | RAM/Storage/Processor/GPU lines in prompt text | all present | ✅ Pass |
| TC-D2 | Electronics type + computing specs | each line appears exactly once (no duplication) | once each | ✅ Pass |
| TC-D3 | `fieldsForType("electronics")` includes gpu | true | true | ✅ Pass |
| TC-D4 | `normaliseDetails({gpu})` preserves value (old drafts safe) | preserved | preserved | ✅ Pass |
| TC-D5 | Pricing-basis status: GPU known when filled / listed missing when empty | known / missing resp. | correct | ✅ Pass |

**Result: 10/10 assertions PASS.**

## 5. Unit Tests — Prompt & Parser (`backend\.venv\Scripts\python.exe tests\parser.test.py`)
| ID | Test | Expected | Actual | Result |
|---|---|---|---|---|
| TC-P1 | Parse well-formed model output | all fields extracted, features as list | correct | ✅ Pass |
| TC-P2 | Keyword de-duplication preserving order | duplicates removed | `laptop, gaming laptop, Dell` | ✅ Pass |
| TC-P3 | Empty model output | safe defaults (empty strings/lists) | defaults | ✅ Pass |
| TC-P4 | Prompt forbids inventing brand/specs/condition | rule present | present | ✅ Pass |
| TC-P5 | Prompt requires ≥half of feature bullets from photo traits | rule present | present | ✅ Pass |
| TC-P6 | Prompt requires honest `PRICE_NOTE` (AI estimate disclaimer) | rule present | present | ✅ Pass |
| TC-P7 | `DEFAULT_CURRENCY=INR` honoured in prompt | INR example used | `\u20b91,999 INR` example | ✅ Pass |
| TC-P8 | Seller details block marked authoritative; no-details fallback forbids guessing condition | present | present | ✅ Pass |

**Result: 13/13 assertions PASS.**

## 6. API Integration Tests (live Gemini)
| ID | Test | Observed result | Result |
|---|---|---|---|
| TC-A1 | `GET /health` | 200 `{status:"ok", service:"pixlist-backend"}` | ✅ Pass |
| TC-A2 | `GET /config` | 200 `geminiConfigured=true`, model + currency reported, no key leaked | ✅ Pass |
| TC-A3 | `POST /generate` synthetic backpack image (Pillow-drawn) | 200; title "Navy Blue Backpack", category "Luggage & Bags", price range "$15.00–$35.00 USD", 5 features, export text generated | ✅ Pass |
| TC-A4 | `POST /generate` Dell G7 photo, original prompt | 200 but quality defect: features echoed form fields (Brand/Model/Condition/Age), descriptions thin, no "gaming laptop" keyword — see §8 | ⚠️ Defect found |
| TC-A5 | Same Dell photo after prompt fix + `DEFAULT_CURRENCY=INR` | 200; photo-grounded features (red backlit keyboard, bezel logo, palm-rest stickers), keyword "gaming laptop", price **₹25,000–35,000 INR** with missing specs named | ✅ Pass |
| TC-A6 | `POST /generate` multi-photo (`files[]` ×2: full + keyboard crop) | 200; title "Dell G7 7500 Gaming Laptop", 6 features incl. numpad/underglow from second angle, price ₹25,000–40,000 INR | ✅ Pass |
| TC-A7 | `POST /generate` legacy single `file` field | 200 (backward compatible) | ✅ Pass |

## 7. Browser End-to-End Tests
| ID | Scenario | Observed result | Result |
|---|---|---|---|
| TC-E1 | Synthetic backpack: upload → generate | Listing rendered; Health Check **Excellent 100/100** | ✅ Pass |
| TC-E2 | Delete the title in the editor | Score drops 100 → **88** instantly; issue shown: "The title is empty. Write a specific title…" | ✅ Pass |
| TC-E3 | Real Dell G7 photo (user run, original prompt) | Correct brand/category; honest price range; Health **90/100** with exactly two warnings (title 19 chars, description 94 chars) | ✅ Pass (checker effective) |
| TC-E4 | Computing dropdowns: RAM=16 GB, storage=512 GB SSD, CPU=Yes→typed, GPU=Yes→typed | Values retained; generation grounds copy+price in them (price note no longer lists RAM/storage/CPU/GPU as unknown) | ✅ Pass |
| TC-E5 | Multi-photo: add 2nd/3rd photos, thumbnails, make-main, results switcher | Upload strip + preview thumbs work; features use second-angle details | ✅ Pass |
| TC-E6 | Seller's real specs run (i9 10th gen, RTX 2070, 16 GB, 512 GB SSD, 3 photos) | Title/price updated (₹45,000–65,000 INR by seller edit/regeneration), Health **100/100** | ✅ Pass |

## 8. Defects Found During Testing → Fixes
1. **TC-A4 feature-echo defect (major):** with structured electronics details, the model merely restated form fields as feature bullets and ignored photo evidence. **Fix:** prompt now requires ≥half the bullets to be photo-visible traits and forbids restating seller fields as bullets. **Verified by TC-A5** (all-photo-grounded features).
2. **Currency default USD** for an Indian-market seller. **Fix:** `DEFAULT_CURRENCY=INR` (+ currency-correct prompt examples per currency). Verified TC-P7/TC-A5.
3. **Auto-detect hid computing specs** (Auto showed only brand/model/colour), causing broad estimates. **Fix:** computing-spec dropdowns shown for Auto + Electronics; `buildDetailsText` includes them for both. Verified TC-D1/TC-E4.
4. **Cosmetic:** "Computing specs" hint text touched the label — CSS spacing fix applied.
5. **Test harness:** parser test crashed printing `₹` on a cp1252 console — fixed by ASCII-safe test output (product behaviour unaffected).

## 9. Build & Lint Gates
- `npm run build` (tsc + Vite production build): **passes** after every feature.
- `npm run lint` (oxlint): no errors; pre-existing warnings only (set-state-in-effect in App/UploadZone/GenerationPanel, static `CopyFieldButton` component pattern in ListingResults, fast-refresh note in Toast). Tracked as tech debt, not blockers.

## 10. Known Limitations (from testing)
- Health Check measures listing *form* (lengths/counts/phrases), not factual truth — a well-formed but wrong draft can still score high; seller review remains mandatory by design.
- Price is an LLM estimate from photo + seller facts; ranges stay wide until specs (CPU/GPU/RAM/storage) are supplied.
- Generation depends on internet + Gemini quota; without a key the UI reports "AI not configured" and generation is disabled (by design).
