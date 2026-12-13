// Runs on the Pixlist app origin (localhost:5173). Detection + draft relay
// use window.postMessage only — the app's strict CSP blocks inline-script
// injection and CSSOM style writes from content scripts, so this bridge
// performs no DOM writes at all.
(function () {
  window.addEventListener("message", function (event) {
    if (event.origin !== window.location.origin) return;
    var data = event.data;
    if (!data || typeof data !== "object") return;

    if (data.type === "PIXLIST_PING_AUTOFILL") {
      window.postMessage(
        { type: "PIXLIST_AUTOFILL_READY" },
        window.location.origin,
      );
      return;
    }

    if (data.type !== "PIXLIST_SEND_LISTING") return;
    chrome.runtime.sendMessage(
      {
        type: "store-draft",
        payload: {
          listing: data.listing,
          brand: data.brand || "",
          detectedKey: data.detectedKey || "",
          uiVersion: data.uiVersion === "frost" ? "frost" : "spatial",
          photos: data.photos || [],
          platform: data.platform || "olx",
          savedAt: Date.now(),
        },
      },
      function () {
        void chrome.runtime.lastError;
      },
    );
  });
})();
