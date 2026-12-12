// Facebook Marketplace create-listing fill script. Best-effort selectors
// with fallbacks. Category is a searchable combobox — filling the text does
// not select a suggestion, so it is reported as a manual step. The user
// reviews everything and presses Post themselves.
chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || msg.type !== "PIXLIST_FILL") return;
  (async function () {
    var core = window.__pixlistFillCore;
    var data = null;
    try {
      data = await chrome.storage.local.get("pixlistDraft");
    } catch (e) {
      /* storage unavailable */
    }
    var payload = data && data.pixlistDraft;
    if (!payload || !payload.listing) {
      sendResponse({
        ok: false,
        error:
          "No draft captured yet — generate a listing in Pixlist and click 'Send to autofill' there first.",
      });
      return;
    }

    var L = payload.listing;
    var filled = [];
    var missing = [];

    var title = core.first([
      'input[aria-label="Title"]',
      'input[aria-label*="title" i]',
      'input[placeholder*="title" i]',
    ]);
    if (title) {
      core.setNative(title, L.productName || "");
      filled.push("title");
    } else missing.push("title");

    var price = core.first([
      'input[aria-label*="price" i]',
      'input[placeholder*="price" i]',
      'input[inputmode="numeric"]',
    ]);
    var priceValue = core.maxPriceNumber(L.suggestedPrice || "");
    if (price && priceValue) {
      core.setNative(price, priceValue);
      filled.push("price");
    } else missing.push("price");

    var descText = [L.shortDescription, L.detailedDescription]
      .filter(Boolean)
      .join("\n\n");
    var desc =
      core.first([
        'textarea[aria-label*="description" i]',
        'textarea[placeholder*="description" i]',
        "textarea",
      ]) ||
      core.first([
        'div[contenteditable="true"][aria-label*="description" i]',
        'div[contenteditable="true"]',
      ]);
    if (desc) {
      if (desc instanceof HTMLTextAreaElement) core.setNative(desc, descText);
      else core.fillContentEditable(desc, descText);
      filled.push("description");
    } else missing.push("description (open the create-listing form first)");

    // Category combobox: typing alone does not select a suggestion.
    var category = core.first([
      'input[aria-label*="categor" i]',
      'input[placeholder*="categor" i]',
    ]);
    if (category && L.category) {
      core.setNative(category, L.category);
      filled.push("category text (pick the suggestion yourself)");
    } else {
      missing.push("category (select manually)");
    }

    if (core.injectPhotos(payload.photos || [])) filled.push("photos");
    else missing.push("photos (upload manually if needed)");

    sendResponse({ ok: true, filled: filled, missing: missing });
  })();
  return true;
});
