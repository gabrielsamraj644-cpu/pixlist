// Popup: shows the captured draft and asks the active OLX/Facebook tab to fill.
var draftInfo = document.getElementById("draftInfo");
var statusEl = document.getElementById("status");
var fillBtn = document.getElementById("fillBtn");

// Display-only cleanup for drafts captured before price normalisation:
// collapse multi-number strings to the min–max range with the ₹/INR form.
function displayPrice(text) {
  var raw = (text || "").trim();
  if (!raw) return "";
  var nums = (raw.match(/\d[\d,]*(?:\.\d+)?/g) || [])
    .map(function (m) { return parseFloat(m.replace(/,/g, "")); })
    .filter(function (n) { return !isNaN(n) && n > 0; });
  if (!nums.length) return raw;
  function fmt(v) {
    var r = Math.round(v * 100) / 100;
    return r.toLocaleString("en-IN", { maximumFractionDigits: r % 1 ? 2 : 0 });
  }
  if (/₹|\binr\b|\brs\.?\b/i.test(raw)) {
    return nums.length === 1
      ? "₹" + fmt(nums[0]) + " INR"
      : "₹" + fmt(Math.min.apply(null, nums)) + " – ₹" + fmt(Math.max.apply(null, nums)) + " INR";
  }
  return nums.length === 1
    ? fmt(nums[0])
    : fmt(Math.min.apply(null, nums)) + " – " + fmt(Math.max.apply(null, nums));
}

function setStatus(text) {
  statusEl.textContent = text;
}

// Header connection pill (presentation only): READY when a draft is synced.
function setConn(ready) {
  var pill = document.getElementById("connPill");
  var text = document.getElementById("connText");
  if (pill) pill.classList.toggle("is-ready", ready);
  if (text) text.textContent = ready ? "READY" : "IDLE";
}

async function refresh() {
  try {
    var result = await chrome.storage.local.get("pixlistDraft");
    var draft = result.pixlistDraft;
    if (!draft || !draft.listing) {
      draftInfo.textContent =
        "No draft captured yet — in Pixlist, generate a listing and click “Send to autofill”.";
      setConn(false);
      return;
    }
    document.documentElement.dataset.ui = draft.uiVersion === "frost" ? "frost" : "lusion";
    var L = draft.listing;
    draftInfo.innerHTML =
      "<strong></strong><span></span><br><span></span>";
    draftInfo.querySelector("strong").textContent = L.productName || "Untitled product";
    draftInfo.querySelectorAll("span")[0].textContent = displayPrice(L.suggestedPrice);
    draftInfo.querySelectorAll("span")[1].textContent =
      String((draft.photos || []).length) + " photo(s) attached";
    // Presentation extras (appended after the price/photos spans above so
    // their indices never shift): platform tag, thumbnail, category pill.
    var tag = document.getElementById("platformTag");
    if (tag) tag.textContent = draft.platform === "facebook" ? "FB" : "OLX";
    var thumbSrc = draft.photos && draft.photos[0];
    if (typeof thumbSrc === "string" && /^(data:|https?:)/.test(thumbSrc)) {
      var img = document.createElement("img");
      img.className = "draft-thumb";
      img.alt = "";
      img.src = thumbSrc;
      draftInfo.insertBefore(img, draftInfo.firstChild);
    }
    if (L.category) {
      var pill = document.createElement("span");
      pill.className = "draft-pill";
      pill.textContent = L.category;
      draftInfo.appendChild(pill);
    }
    setConn(true);
  } catch (e) {
    draftInfo.textContent = "Could not read the captured draft.";
    setConn(false);
  }
}

fillBtn.addEventListener("click", async function () {
  var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  var tab = tabs && tabs[0];
  if (!tab) {
    setStatus("No active tab found.");
    return;
  }
  try {
    var res = await chrome.tabs.sendMessage(tab.id, { type: "PIXLIST_FILL" });
    if (res && res.ok) {
      setStatus(
        "Filled: " + (res.filled.join(", ") || "nothing") +
          ".\nMissing/manual: " + (res.missing.join(", ") || "none") +
          ".\nReview everything, then submit on the platform yourself.",
      );
    } else {
      setStatus(
        (res && res.error) ||
          "No response from this page. Open the OLX posting form or Facebook “Create new listing” form first, then click Fill.",
      );
    }
  } catch (e) {
    setStatus(
      "Could not reach this page. Open the OLX posting form or Facebook “Create new listing” form first (after choosing a category on OLX), then click Fill.",
    );
  }
});

refresh();
