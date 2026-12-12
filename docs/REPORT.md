# Pixlist — Main Project Report (Draft)

> **Fill the title-page block before submission** (single place to edit):
> - College / University: *[college name]*
> - Department: *[department]*
> - Guide: *[guide name, designation]*
> - Team: *[member names + register numbers — 4 rows]*
> - Academic year / semester: *[ ]*
>
> Companion docs: [SRS](SRS.md) · [Design](DESIGN.md) · [Testing](TESTING.md) · [Viva Q&A](VIVA_QA.md)
> Screenshots marked `[Figure]` should be captured from the running app during the demo.

---

## Abstract

Pixlist automates the repetitive listing work that slows down small sellers. Upload one or more product photos, optionally add facts a photo cannot show (condition, brand, model, and for computing devices RAM/storage/CPU/GPU via dropdowns), and a Gemini vision model drafts the title, short and detailed descriptions, category, key features, search keywords, and a labelled AI price estimate in under a minute. A deterministic Listing Health Check then scores the draft on completeness, specificity, and keyword coverage, naming each weakness with a concrete fix. Every field is editable, and the listing exports as plain text to any marketplace, so sellers keep their existing workflow instead of being locked into one platform. The system is grounded by design: the model describes only what is visible or seller-provided, prices as an honest range naming unknown value drivers, and never publishes anything itself.

**Keywords:** AI listing generator · vision-language model · prompt grounding · marketplace automation · listing quality scoring

---

## 1. Introduction

### 1.1 Problem statement
Reselling an item online should take minutes, but every listing demands the same structured work: a searchable title, short and long descriptions, a category, attributes, keywords, and a defensible price. The blank description box is where listings stall — sellers guess prices, paste generic text between platforms, and abandon drafts. Marketplace search rewards complete, keyword-rich listings, yet the sellers who most need visibility (students, part-time and home-business sellers) have the least time to produce it.

### 1.2 Existing solutions and their gaps
Marketplace-native listing flows provide forms and templates but no writing assistance, and each is locked to its own platform. Generic AI writers produce free prose, not the structured fields a listing requires, and routinely invent brands, specifications, or condition claims a seller cannot verify. Neither class helps a seller who sells the same item type across several platforms.

### 1.3 Objectives
1. Generate a complete, structured, editable listing draft from 1–5 product photos.
2. Ground all copy in photo-visible traits and seller-provided facts; never invent specs or condition.
3. Estimate price as a labelled range with reasoning and named unknowns; narrow it when the seller supplies specs (computing dropdowns: RAM, storage type/size, CPU, GPU).
4. Score draft quality deterministically (Listing Health Check) and suggest specific fixes.
5. Export platform-neutrally (copy / `.txt` download) with no auto-publishing.

### 1.4 Scope
Single-user web studio (Overview / Create listing / History). In scope: multi-photo upload, optional details with type-specific fields, Gemini generation, live preview editing, health scoring, pricing-basis transparency, text export, in-memory session history. Out of scope (future work): accounts/database, marketplace API publishing, live market-price data, payments.

---

## 2. Literature Survey

**Marketplace listing flows.** Platforms such as eBay, Vinted, Shopify and Facebook Marketplace structure selling around the same field set (title, description, category, attributes, keywords/tags, price) and rank complete listings higher in search. Their flows optimise the platform's catalogue; cross-platform sellers repeat identical typing per platform, and no platform offers neutral, reusable drafts.

**AI copywriting tools.** General-purpose LLM writers (typing assistants applied to product copy) reduce blank-page effort but output unstructured prose, require manual reformatting into listing fields, and are prone to hallucinated attributes (invented materials, compatibility, condition) — unacceptable for commerce copy where buyers rely on stated facts.

**Vision-language models.** Modern multimodal models (e.g., Google Gemini's vision-capable models, accessed here via the `google-genai` SDK) can read product photos — identifying form factor, visible branding, controls, ports and markings — making photo→structured-listing generation feasible. Their reliability for commerce depends on prompting discipline (grounding rules, authoritative seller facts, uncertainty handling) and output validation, which this project implements explicitly.

**Price estimation.** Automated valuation from photos alone is unreliable without market data; credible systems must communicate uncertainty. Pixlist therefore outputs ranges with explanatory notes and a basis panel (known vs missing seller details) instead of a single "AI price".

**Gap addressed:** a neutral, grounded, structured draft + quality score + transparent estimate, reusable on any marketplace.

---

## 3. System Analysis

### 3.1 Existing system
Manual listing in platform forms. Drawbacks: repetitive typing per item/platform; blank-page stall; inconsistent completeness/keywords → poor search visibility; guessed prices; drafts abandoned. (`[Figure 3.1: manual listing effort — seller preparing the same fields repeatedly]`)

### 3.2 Proposed system
Photo(s) → optional seller facts (incl. computing dropdowns) → grounded Gemini generation (FastAPI backend, key server-side) → structured draft → live preview editing with Health Check → copy/`.txt` export to any marketplace. Session history keeps drafts reopenable during the session.

### 3.3 Feasibility
- **Technical:** standard stack (React/TypeScript/Vite, FastAPI/Pillow, Gemini vision API); core loop proven live (see Chapter 7). Risks are dependency on internet/API quota — mitigated by clear error states and draft preservation; a cached-result/recorded demo is the demo-day fallback.
- **Economic:** runs locally at zero infrastructure cost; Gemini free tier suffices for development/demo; paid tiers scale with usage if productised.
- **Operational:** browser-only UI, no training or accounts; sellers already know marketplace fields.

### 3.4 Development model
Iterative/incremental: Streamlit prototype → React+FastAPI rebuild → increments (Health Check, prompt grounding fix from test evidence, computing-spec dropdowns, multi-photo), each gated by unit tests + live browser verification.

---

## 4. System Design

(See [DESIGN.md](DESIGN.md) for module tables, API contract, Health Check algorithm, and prompt-grounding design. Summary:)

- **Architecture:** React SPA ↔ FastAPI (`/health`, `/config`, `/generate`) ↔ Gemini vision model; drafts/photos in browser session memory only.
- **Key algorithms:** grounded prompt construction with authoritative seller facts; labelled-text parser with defaults; deterministic health scoring (13 checks, fail −12 / warn −5); pricing-basis derivation from known/missing details.
- **Data:** no server database by design (privacy, zero-setup demo); `ProductListing` / `ProductDetails` / `SessionListing` shapes defined in `frontend/src/types.ts`.

`[Figure 4.1: architecture diagram from DESIGN.md]` `[Figure 4.2: data-flow — upload → details → generate → refine → export]`

---

## 5. Implementation

| Module | Highlights |
|---|---|
| `UploadZone.tsx` | 1–5 photos, drag-drop + picker, validation (type/≤10 MB), thumbnails: remove / make-main (cover) / add |
| `ProductDetails.tsx` + `details.ts` | Type-specific optional fields; condition dropdown; **computing specs** for Auto/Electronics: RAM dropdown (2 GB–64 GB+), storage size (128 GB–2 TB+) + type (SSD/HDD) composed to `"512 GB SSD"`, CPU/GPU `Don't know / Yes` revealing model inputs; `buildDetailsText` merges computing fields for Auto too |
| `gemini_client.py` | Grounded prompt (seller facts authoritative; ≥half of feature bullets must be photo-visible; honest range pricing), 1..n image parts with multi-photo instruction, tolerant parser |
| `backend/app/main.py` | `/generate` merges legacy `file` + `files[]` (cap 5), per-file validation (400s with filenames), threadpool SDK call, JSON errors (502/500) |
| `healthCheck.ts` | 13-check deterministic scorer, live in editor (see DESIGN §6) |
| `ListingResults.tsx` | Live preview (+ photo switcher), per-field editors/copy buttons, pricing-basis panel, Health Check panel, `.txt` export |
| `api.ts` / `types.ts` | Typed client, snake→camel normalisation, timeouts; in-memory `SessionListing[]` history (max 8) |

Implementation notes: API key server-side only (`/config` exposes readiness, never the key); generation failures preserve the previous draft; `DEFAULT_CURRENCY` (default INR) drives prompt examples and UI labels.

`[Figure 5.1: studio — upload + computing dropdowns]` `[Figure 5.2: generated listing + Health Check 100/100]`

---

## 6. Testing

(See [TESTING.md](TESTING.md) for full tables.) Summary of executed suites:

- **Unit (offline):** Health Check 12/12 assertions; details handling 10/10; prompt/parser 13/13 — all PASS, runnable via `node tests/*.test.mjs` and `python tests/parser.test.py`.
- **API integration (live):** `/health` & `/config` 200; generation 200 for synthetic image, single real photo, multi-photo, and legacy single-file.
- **Browser E2E (live):** upload→generate→edit→export on real photos; Health Check reactivity (delete title: 100 → 88 with fix suggestion); dropdown specs demonstrably narrow the price note's unknowns.
- **Gates:** production build (tsc+Vite) passes; oxlint warnings only (pre-existing patterns, no errors).

A real defect was found and fixed through testing: the model initially echoed seller form fields as "features" instead of describing the photo (see §7) — prompt revised and re-verified.

---

## 7. Results and Discussion

Case study — Dell G7 gaming laptop (seller photos; fair condition, 4 years; specs supplied in later runs):

| Run | Configuration | Observed output |
|---|---|---|
| A. Original prompt, 1 photo, USD | Details: brand/model/condition/age only | Title "Dell G7 7500 Laptop"; features merely echoed form fields; description 94 chars, no photo traits; price $300–450 (single-point style range, USD); Health **90/100** (short-title + thin-description warnings — checker caught the weakness) |
| B. Fixed prompt (photo-trait rule), INR | Same photo/details | Title "Dell G7 7500 Gaming Laptop"; features all photo-visible (red backlit keyboard, bezel logo, palm-rest stickers); added keyword "gaming laptop"; price **₹25,000–35,000** with note naming unknown CPU/RAM/storage |
| C. Multi-photo (full + keyboard close-up) | 2 photos | 6 features incl. numpad + underglow strip visible only in second angle; seller facts labelled "(per seller details)"; ₹25,000–40,000 |
| D. Computing dropdowns filled (test placeholders) | RAM 16 GB, 512 GB SSD, CPU/GPU typed | Specs surfaced as features; price note stopped listing RAM/storage/CPU/GPU as unknown; ₹35,000–48,000 |
| E. Seller's real specs (i9 10th gen, RTX 2070, 16 GB, 512 GB SSD, 240W charger, 300 Hz, 3 photos) | Full details | Health **100/100**; price ₹45,000–65,000 — range shifts up/narrows as real value drivers are supplied |

**Discussion.** (1) Prompt grounding is the difference between a form-echo and a sellable draft — Run A→B. (2) The Health Check correctly flagged Run A's weaknesses before any human review. (3) Spec dropdowns measurably improve estimate credibility (unknowns list shrinks; price moves). (4) Multi-photo adds verifiable detail (numpad, underglow, stickers). Limitations observed: health scoring measures form, not truth; prices remain estimates whose width reflects missing specs; generation needs internet + API quota.

`[Figure 7.1: Run A vs Run B listing comparison]` `[Figure 7.2: Health Check panel, 100/100]`

---

## 8. Conclusion and Future Work

Pixlist delivers the objectives: structured drafts from photos, grounded copy, honest range pricing with a visible basis, deterministic quality scoring with fixes, editable output, and neutral export — verified by unit, API, and browser testing on real items.

**Future work:** structured JSON output mode for the model; two-pass flow (detect device class first, then ask specs); persistent accounts/history (database or `localStorage` sync); marketplace-specific export templates (eBay/Vinted/Facebook field mapping); battery-health prompts for laptops; Indic-language copy; consented market-data price narrowing; mobile layout polish; offline cached-demo mode.

---

## References
1. Google Gemini API documentation — vision models & `google-genai` SDK.
2. FastAPI documentation (Uvicorn, CORS, file uploads).
3. React + TypeScript + Vite documentation.
4. Tailwind CSS documentation.
5. Marketplace seller documentation: eBay Seller Hub, Vinted item listing, Shopify product templates, Facebook Marketplace commerce policies (listing field structures referenced in §2).
