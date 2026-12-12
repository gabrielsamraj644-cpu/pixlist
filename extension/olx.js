// OLX (olx.in) fill script. Best-effort selectors with fallbacks — OLX
// redesigns its posting form periodically, so misses are reported back to
// the popup instead of failing silently. The user reviews and submits.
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

    // Category/Type assist (best-effort): on the category picker, click the
    // entry matching the listing category; on the attributes form, click
    // the Type toggle matching the detected device. Runs first so any
    // re-render settles before fields are filled below.
    var deviceLabel = null;
    var detected = (payload.detectedKey || "").toLowerCase();
    var haystack = (L.productName || "") + " " + (L.category || "");
    haystack = haystack.toLowerCase();
    if (
      detected === "laptop" ||
      /\blaptop\b|\bnotebook\b|\bmacbook\b/.test(haystack)
    )
      deviceLabel = "Laptop";
    else if (
      detected === "computer" ||
      /\bdesktop\b|\bcomputer\b|\bimac\b/.test(haystack)
    )
      deviceLabel = "Computer/Desktop";
    else if (
      detected === "phone" ||
      /\bphone\b|\bsmartphone\b|\bmobile\b/.test(haystack)
    )
      deviceLabel = "Mobile";
    else if (
      detected === "tablet" ||
      /\btablet\b|\bipad\b/.test(haystack)
    )
      deviceLabel = "Tablet";

    var clickByText = function (texts) {
      var els = Array.prototype.slice.call(
        document.querySelectorAll(
          'button, a, li, [role="button"], [role="radio"], [role="option"]',
        ),
      );
      return (
        els.find(function (el) {
          var t = (el.innerText || el.textContent || "").trim().toLowerCase();
          return texts.some(function (w) {
            return t === w || t.indexOf(w) === 0;
          });
        }) || null
      );
    };

    if (
      !core.first([
        'input[name="title"]',
        'input[aria-label*="title" i]',
      ])
    ) {
      var catWord = (L.category || "")
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter(Boolean)[0];
      var catEl = catWord ? clickByText([catWord]) : null;
      if (catEl) {
        catEl.click();
        sendResponse({
          ok: true,
          filled: [
            "category: " + (catEl.innerText || "").trim().slice(0, 40),
          ],
          missing: ["open the attributes form, then Fill again"],
        });
        return;
      }
    }

    if (deviceLabel) {
      var typeEl = clickByText([deviceLabel.toLowerCase()]);
      if (typeEl) {
        typeEl.click();
        filled.push("type: " + deviceLabel);
      }
    }

    var title = core.first([
      'input[name="title"]',
      'input[aria-label*="title" i]',
      'input[placeholder*="title" i]',
      'input[id*="title" i]',
    ]);
    if (title) {
      core.setNative(title, (L.productName || "").slice(0, 70));
      filled.push("title");
      if ((L.productName || "").length > 70)
        missing.push("title trimmed to OLX 70-char limit");
    } else missing.push("title");

    var brandInput =
      core.fieldForLabel(["Brand"]) ||
      core.first([
        'input[aria-label*="brand" i]',
        'input[placeholder*="brand" i]',
      ]);
    var brandValue =
      (payload.brand || "").trim() ||
      (L.productName || "").trim().split(/\s+/)[0] ||
      "";
    if (brandInput && brandValue) {
      try {
        brandInput.focus();
        try {
          brandInput.click();
        } catch (e) {
          /* click is best-effort (opens the dropdown on some widgets) */
        }
        await new Promise(function (resolve) {
          setTimeout(resolve, 450);
        });
        var findOption = function () {
          return Array.prototype.slice
            .call(
              document.querySelectorAll(
                '[role="option"], [role="listbox"] *, li',
              ),
            )
            .find(function (o) {
              return (
                (o.innerText || "").trim().toLowerCase() ===
                brandValue.toLowerCase()
              );
            });
        };
        var option = findOption();
        if (!option) {
          core.setNative(brandInput, brandValue);
          await new Promise(function (resolve) {
            setTimeout(resolve, 600);
          });
          option = findOption();
        }
        if (option) {
          option.click();
          filled.push("brand");
        } else {
          missing.push(
            'brand (typed "' + brandValue + '" — pick it from the dropdown)',
          );
        }
      } catch (e) {
        missing.push("brand (could not interact — select manually)");
      }
    } else {
      missing.push("brand");
    }

    var descText = [L.shortDescription, L.detailedDescription]
      .filter(Boolean)
      .join("\n\n");
    var desc = core.first([
      'textarea[name="description"]',
      'textarea[aria-label*="description" i]',
      'textarea[placeholder*="description" i]',
      "textarea",
    ]);
    if (desc) {
      core.setNative(desc, descText);
      filled.push("description");
    } else missing.push("description (open the details form first)");

    var price = core.first([
      'input[name="price"]',
      'input[aria-label*="price" i]',
      'input[placeholder*="price" i]',
      'input[inputmode="numeric"]',
    ]);
    var priceValue = core.maxPriceNumber(L.suggestedPrice || "");
    if (price && priceValue) {
      core.setNative(price, priceValue);
      filled.push("price");
    } else missing.push("price");

    if (core.injectPhotos(payload.photos || [])) filled.push("photos");
    else missing.push("photos (upload manually if needed)");

    sendResponse({ ok: true, filled: filled, missing: missing });
  })();
  return true;
});
