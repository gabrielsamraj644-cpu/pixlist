# Pixlist — Viva / Review Questions & Model Answers

> For college review and hackathon judging. Keep answers short; expand only if asked.
> Companion docs: [SRS](SRS.md) · [Design](DESIGN.md) · [Testing](TESTING.md) · [Report](REPORT.md)

---

### 1. What problem does Pixlist solve?
Listing an item for resale repeats the same work every time — title, descriptions, category, attributes, keywords, price. Sellers (students, small home businesses) stall on the blank description box, guess prices, and abandon drafts. Pixlist drafts the complete structured listing from photos in seconds; the seller only reviews and edits.

### 2. Why is this different from just asking ChatGPT/Gemini to "write a description"?
Generic AI gives prose. A marketplace listing is *structured fields* that must be complete, searchable, and truthful. Pixlist adds: a grounding prompt that forbids invented specs/condition, seller-provided facts treated as authoritative, a computed price-basis panel (what the estimate is based on / what's missing), a deterministic Health Check with fix suggestions, full editability, and platform-neutral text export. The model is one component — the workflow around it is the product.

### 3. How do you stop the AI from hallucinating (inventing specs)?
Three layers: (1) prompt rules — describe only visible traits or seller-stated facts, never infer condition, name unknowns in the price note; (2) seller details are explicitly marked authoritative and override visual guesses; (3) deterministic post-checks — the Health Check flags ungrounded condition wording and hype phrases. The seller also reviews every field before export; nothing auto-publishes.

### 4. Why Google Gemini? Could you use another model?
Gemini's vision models accept image + text in one call and are available via a free-tier API key, which suits a student project. The integration sits behind `gemini_client.py` (`generate_product_listing` takes Pillow images), so swapping providers means rewriting one module, not the app.

### 5. How is the price estimated? Is it accurate?
It is an LLM estimate from category + visible traits + seller specs — presented as a **range** with a note naming the missing value drivers. It is deliberately *not* a market lookup: no live marketplace data is claimed. When CPU/RAM/storage are supplied via the dropdowns, ranges narrow (observed: ₹25k–35k unknown-specs → ₹35k–48k placeholder specs → ₹45k–65k for the seller's real i9/RTX 2070 machine). Honesty about uncertainty is a feature.

### 6. Why a custom text parser instead of JSON/structured output?
The prompt asks for labelled sections; `_parse_listing_response` is tolerant (wrapped lines, blank-line separators, keyword de-duplication) and unit-tested. It also keeps the prompt human-auditable — reviewers can read exactly what the model was told. Moving to Gemini's structured-output JSON mode is a planned hardening step (future work).

### 7. Why is there no database / login?
Privacy and scope: drafts contain personal items/photos; keeping everything in browser session memory means nothing leaves the machine except the generation request itself, and there is no account surface to secure for a single-user demo. Persistence (accounts, cloud history) is future work — the `SessionListing` shape already carries everything needed to persist later.

### 8. How is the API key secured?
It lives only in the backend server's `.env` (git-ignored; `.env.example` is the shareable template). The browser receives only readiness metadata from `/config` (configured? model? currency? limits?) — never the key. Uploads are validated server-side (extension, 10 MB, PIL decode) before any AI call.

### 9. Explain the Health Check algorithm.
Thirteen deterministic checks (title/description lengths, category, feature count 3–6, duplicates, keyword count 5–10, price + note presence, hype-phrase scan, ungrounded-condition scan). Score starts at 100; fail −12, warn −5; grades: ≥90 Excellent, ≥75 Good, ≥55 Fair. It runs client-side on the editable draft, so it re-scores live. Live proof: deleting the title dropped a draft 100 → 88 with a specific fix suggestion.

### 10. How does multi-photo work?
Frontend: picker/drag-drop accepts up to 5 photos, thumbnails support remove/make-main/add. Backend: `POST /generate` accepts repeated `files` (legacy single `file` still works), validates each, sends all as image parts with "first photo is the main view, rest are angles of the same item" instruction. Second-angle details (e.g., keyboard close-up) demonstrably improved copy in tests.

### 11. The computing dropdowns — why RAM/storage/CPU/GPU dropdowns?
These specs are invisible in a photo but dominate resale value for laptops/phones/tablets. Auto-detect happens *during* generation, so the form shows the (optional) computing section upfront for Auto + Electronics; dropdowns reduce typing errors and produce clean prompt text ("16 GB", "512 GB SSD"). CPU/GPU use Yes→type-box because free-model names are too varied to dropdown.

### 12. What testing did you do?
35 deterministic unit assertions (Health Check 12, details handling 10, prompt/parser 13) runnable offline; live API tests (single/multi/legacy generation, health/config); browser E2E including a real laptop with real specs; production build + lint gates. Full tables in [TESTING.md](TESTING.md). Testing caught a real defect (model echoing form fields as features) which the prompt fix resolved — verified by re-run.

### 13. What are the limitations?
- Depends on internet + Gemini quota/key; no offline generation.
- Price is an estimate, not market data.
- Health Check measures form, not truth.
- Session-only storage: closing the tab loses drafts.
- Custom text parser is more brittle than structured JSON output.
- English copy only in this build.

### 14. Scalability / future work?
Accounts + database persistence, marketplace-specific export templates (eBay/Vinted/Facebook fields), structured JSON output mode, two-pass "detect device → ask specs → generate" flow, battery-health prompts for laptops, Indic-language listings, price narrowing via consented market-data integration, mobile polish. The modular split (prompt/parser isolated in `gemini_client.py`, scoring pure in `healthCheck.ts`) is there to make each step small.

### 15. Technology stack — justify each choice.
React+TypeScript (typed components, fast iteration) · Vite (dev speed, static build) · Tailwind (utility styling, design-system CSS vars) · FastAPI (async Python endpoint, auto docs, threadpool for blocking SDK) · Pillow (image validation) · google-genai SDK (vision model) · no database (see Q7).

### 16. Your individual contribution? (fill per member)
- *[Member 1]* Frontend studio/editor + Health Check UI
- *[Member 2]* Backend/FastAPI + Gemini prompt & parser
- *[Member 3]* Details system (dropdowns, pricing-basis) + testing
- *[Member 4]* UX/polish, demo, documentation
*(Replace with the team's actual split before the review.)*

### 17. SDLC model used?
Iterative/incremental: prototype (Streamlit legacy in repo history) → React+FastAPI rebuild → feature increments (Health Check, multi-photo, spec dropdowns), each gated by unit tests + live browser runs. Defect found in testing (feature-echo) fed back into the prompt increment.

### 18. One-line summary of the project?
"One photo in, a complete editable listing out — grounded in what the seller can verify, priced honestly as a range, and scored before it publishes."
