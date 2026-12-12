# Pixlist Autofill — browser extension (OLX + Facebook Marketplace)

Fill-first, submit-yourself helper for Pixlist drafts. You stay logged in on the
marketplace site with your own account; the extension only fills form fields
for your review. **It never logs in for you, never sees your marketplace
password, and never presses Publish/Post.**

## Install (Chrome / Edge, unloaded unpacked)

1. Open `chrome://extensions` (Edge: `edge://extensions`).
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select this `extension/` folder.
4. Pin the extension if you like (puzzle-piece icon → Pixlist Autofill).

## Use

1. In Pixlist (running locally at `http://localhost:5173` or
   `http://127.0.0.1:5173`), generate/edit your listing as usual.
2. In the export bar, click **Send to autofill** (appears only when this
   extension is installed). The draft + up to 3 photos (max ~3 MB total) are
   captured into the extension's local storage.
3. Open the sell flow **in your own logged-in session**:
   - OLX: `https://www.olx.in/posting` — pick a category first so the details form appears.
   - Facebook: `https://www.facebook.com/marketplace/create/item/`
4. Click the extension icon → **Fill OLX / Facebook tab**.
5. **Review every field**, fix anything missing (the popup lists what it
   filled vs what to do manually), then submit on the platform yourself.

## What it fills / does not fill

| Field | OLX | Facebook |
|---|---|---|
| Title | ✅ best-effort selectors | ✅ best-effort selectors |
| Description | ✅ textarea | ✅ textarea or contenteditable |
| Price | ✅ highest number of the AI range only — confirm it yourself | ✅ same |
| Photos | ✅ tries first ≤3 captured photos via the file input | ✅ same |
| Category | ✅ tries to click the matching category, and the Type toggle (Laptop/Computer/Desktop…) on the attributes form — confirm the selection yourself | ⚠️ types the category text — **you must pick the suggestion** |

## Limitations (read before demoing)

- Selectors are best-effort fallbacks written without a logged-in test
  session: OLX/Facebook redesign frequently, so a field may report
  "missing" — fill those manually.
- Platforms use bot checks (CAPTCHA/OTP/speed heuristics). Supervised,
  human-paced use for your own listings; automated bulk posting violates
  platform rules and is not supported by design.
- Photo transfer is capped (first 3 photos, ~3 MB total) due to extension
  storage limits; upload extras manually.
- Pixlist must be served from `localhost:5173` / `127.0.0.1:5173` for the
  bridge script to load.
