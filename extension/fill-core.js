// Shared fill helpers for OLX/Facebook content scripts (loaded first).
// React-controlled inputs need the native value setter + input/change events,
// otherwise the platform's state never sees the typed value.
(function () {
  function setNative(el, value) {
    try {
      var proto =
        el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      var descriptor = Object.getOwnPropertyDescriptor(proto, "value");
      if (descriptor && descriptor.set) descriptor.set.call(el, value);
      else el.value = value;
    } catch (e) {
      // Non-input elements (combobox divs etc.): fall back gracefully.
      try {
        el.value = value;
      } catch (e2) {
        el.textContent = value;
      }
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  function first(selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el) return el;
    }
    return null;
  }

  function fillContentEditable(el, text) {
    el.focus();
    document.execCommand("selectAll", false, null);
    document.execCommand("insertText", false, text);
    el.dispatchEvent(new InputEvent("input", { bubbles: true }));
  }

  function injectPhotos(photos) {
    var input =
      document.querySelector('input[type="file"][accept*="image"]') ||
      document.querySelector('input[type="file"]');
    if (!input || !photos || !photos.length) return false;
    try {
      var dt = new DataTransfer();
      photos.slice(0, 3).forEach(function (p) {
        var binary = atob(p.dataBase64);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        dt.items.add(
          new File([bytes], p.name || "photo.jpg", {
            type: p.type || "image/jpeg",
          }),
        );
      });
      input.files = dt.files;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    } catch (e) {
      return false;
    }
  }

  // One plain number for the platform price field: the upper end of a
  // range (or the price itself when single). Decimals stay intact, so
  // "$24.99" sends 24.99 — never 99.
  function maxPriceNumber(priceText) {
    var matches = (priceText || "").match(/\d[\d,]*(?:\.\d+)?/g) || [];
    var values = matches
      .map(function (m) {
        return parseFloat(m.replace(/,/g, ""));
      })
      .filter(function (n) {
        return !isNaN(n) && n > 0;
      });
    if (!values.length) return "";
    var max = Math.max.apply(null, values);
    return String(Math.round(max * 100) / 100);
  }

  // Autofill price for OLX/Facebook fields (INR-enforced): prefer the
  // app-computed numericPrice midpoint (e.g. 4700 for "₹4,200 – ₹5,200");
  // otherwise parse the midpoint of the ₹ amounts after stripping commas.
  // A stray USD price ("$50 – $63 USD") is converted at ₹84/$ first, so a
  // raw "63" can never land in a price field.
  function autofillPriceNumber(listing) {
    if (listing && isFinite(listing.numericPrice) && listing.numericPrice > 0) {
      return String(Math.round(listing.numericPrice));
    }
    var priceText = (listing && listing.suggestedPrice) || "";
    var values = (priceText.replace(/,/g, "").match(/\d+(\.\d+)?/g) || [])
      .map(Number)
      .filter(function (n) {
        return !isNaN(n) && n > 0;
      });
    if (!values.length) return "";
    if (/\$|\bUSD\b/i.test(priceText) && !/₹|\bINR\b/i.test(priceText)) {
      values = values.map(function (n) {
        return Math.max(100, Math.round((n * 84) / 50) * 50);
      });
    }
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    return String(Math.round(((min + max) / 2 / 50)) * 50);
  }

  function fieldForLabel(texts) {
    var wanted = texts.map(function (t) {
      return t.toLowerCase();
    });
    var nodes = Array.prototype.slice.call(
      document.querySelectorAll("label, div, span, p"),
    );
    function labelText(node) {
      return (node.innerText || "")
        .replace(/\s*\*+\s*$/, "")
        .trim()
        .toLowerCase();
    }
    function controlNear(node) {
      if (node.htmlFor) {
        var byId = document.getElementById(node.htmlFor);
        if (byId) return byId;
      }
      var container = node.parentElement;
      for (var depth = 0; depth < 4 && container; depth++) {
        var el = container.querySelector(
          'input, textarea, select, [contenteditable="true"]',
        );
        if (el) return el;
        container = container.parentElement;
      }
      return null;
    }
    // Pass 1: exact label text. Pass 2: label text prefix.
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < nodes.length; i++) {
        var txt = labelText(nodes[i]);
        var hit =
          pass === 0
            ? wanted.indexOf(txt) >= 0
            : wanted.some(function (w) {
                return txt.indexOf(w) === 0;
              });
        if (hit) {
          var control = controlNear(nodes[i]);
          if (control) return control;
        }
      }
    }
    return null;
  }

  window.__pixlistFillCore = {
    setNative: setNative,
    first: first,
    fieldForLabel: fieldForLabel,
    fillContentEditable: fillContentEditable,
    injectPhotos: injectPhotos,
    maxPriceNumber: maxPriceNumber,
    autofillPriceNumber: autofillPriceNumber,
  };
})();
