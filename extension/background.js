// Pixlist Autofill background: stores the captured draft for the popup/content scripts.
chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg && msg.type === "store-draft") {
    chrome.storage.local.set({ pixlistDraft: msg.payload }, function () {
      sendResponse({ ok: !chrome.runtime.lastError });
    });
    return true; // async response
  }
  if (msg && msg.type === "get-draft") {
    chrome.storage.local.get(["pixlistDraft"], function (result) {
      sendResponse(result.pixlistDraft || null);
    });
    return true; // async response
  }
  return false;
});
