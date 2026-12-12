// Popup: shows the captured draft and asks the active OLX/Facebook tab to fill.
var draftInfo = document.getElementById("draftInfo");
var statusEl = document.getElementById("status");
var fillBtn = document.getElementById("fillBtn");

function setStatus(text) {
  statusEl.textContent = text;
}

async function refresh() {
  try {
    var result = await chrome.storage.local.get("pixlistDraft");
    var draft = result.pixlistDraft;
    if (!draft || !draft.listing) {
      draftInfo.textContent =
        "No draft captured yet — in Pixlist, generate a listing and click “Send to autofill”.";
      return;
    }
    var L = draft.listing;
    draftInfo.innerHTML =
      "<strong></strong><span></span><br><span></span>";
    draftInfo.querySelector("strong").textContent = L.productName || "Untitled product";
    draftInfo.querySelectorAll("span")[0].textContent = L.suggestedPrice || "";
    draftInfo.querySelectorAll("span")[1].textContent =
      String((draft.photos || []).length) + " photo(s) attached";
  } catch (e) {
    draftInfo.textContent = "Could not read the captured draft.";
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
