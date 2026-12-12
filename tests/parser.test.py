"""Unit tests for the Gemini prompt builder and structured-response parser.

Deterministic: no network calls. Run from the repo root with the backend venv:
    backend\\.venv\\Scripts\\python.exe tests\\parser.test.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ["DEFAULT_CURRENCY"] = "INR"

from gemini_client import _build_listing_prompt, _parse_detection, _parse_listing_response

failures = 0


def check(name, cond, extra=""):
    global failures
    extra = str(extra).encode("ascii", "backslashreplace").decode("ascii")
    print(f"{'PASS' if cond else 'FAIL'} {name} {extra}")
    if not cond:
        failures += 1


SAMPLE = """PRODUCT_NAME: Dell G7 7500 Gaming Laptop

SHORT_DESCRIPTION: Used gaming laptop with red backlit keyboard.

DETAILED_DESCRIPTION: A black gaming laptop with red backlighting.
Second paragraph about the palm rest stickers.

CATEGORY: Electronics

KEY_FEATURES:
- Red backlit keyboard
- Dell logo on lower bezel

KEYWORDS: laptop, gaming laptop, laptop, Dell

SUGGESTED_PRICE: \u20b925,000 - \u20b935,000 INR

PRICE_NOTE: This is an AI-generated estimate, not a verified market value.
"""

parsed = _parse_listing_response(SAMPLE)
check("parser: product name", parsed["product_name"] == "Dell G7 7500 Gaming Laptop", repr(parsed["product_name"]))
check("parser: category", parsed["category"] == "Electronics")
check("parser: features list", parsed["key_features"] == ["Red backlit keyboard", "Dell logo on lower bezel"], repr(parsed["key_features"]))
check("parser: keywords deduped", parsed["keywords"] == "laptop, gaming laptop, Dell", repr(parsed["keywords"]))
check("parser: price kept", "25,000" in parsed["suggested_price"], repr(parsed["suggested_price"]))
check("parser: price note kept", parsed["suggested_price_note"].startswith("This is an AI-generated estimate"))

empty = _parse_listing_response("")
check("parser: empty input gives defaults", empty["product_name"] == "" and empty["key_features"] == [] and empty["keywords"] == "")

prompt = _build_listing_prompt("Condition: Fair\nBrand: Dell")
check("prompt: forbids invented specs", "Never invent brand" in prompt)
check("prompt: features must use photo traits", "At least half of the bullets must describe traits visible in the photo" in prompt)
check("prompt: price note honesty rule", "PRICE_NOTE must state that this is an AI-generated estimate" in prompt)
check("prompt: INR currency honoured", "CURRENCY: INR" in prompt)
check("prompt: currency override USD", "CURRENCY: USD" in _build_listing_prompt(None, "USD"))
check("prompt: invalid currency falls back to env", "CURRENCY: INR" in _build_listing_prompt(None, "XX"))
check("prompt: FMCG MRP/expiry grounding rule", "Never invent an MRP, expiry date, or quantity" in prompt)
check("prompt: seller details authoritative", "SELLER-PROVIDED DETAILS (authoritative):" in prompt and "Condition: Fair" in prompt)
check("prompt: no-details fallback grounds the model", "Do not guess condition" in _build_listing_prompt(None))
check("prompt: model rule forbids guessing from shape", "Never guess a model from the product's shape" in prompt)
check("prompt: generic form when model is unknown", '"Dell gaming laptop"' in prompt and "MODEL RULE" in prompt)
mangled = _parse_listing_response(SAMPLE.replace("₹25,000 - ₹35,000 INR", "₹35,000 - 43,750 INR - ₹55,000 INR"))
check("parser: mangled price collapses to one clean range", mangled["suggested_price"] == "₹35,000 – ₹55,000 INR", repr(mangled["suggested_price"]))
single_price = _parse_listing_response(SAMPLE.replace("₹25,000 - ₹35,000 INR", "₹35,000 INR"))
check("parser: single price stays a clean single", single_price["suggested_price"] == "₹35,000 INR", repr(single_price["suggested_price"]))
check("parser: clean range uses en dash form", parsed["suggested_price"] == "₹25,000 – ₹35,000 INR", repr(parsed["suggested_price"]))
check("detect parse: exact word", _parse_detection("laptop") == "laptop")
check("detect parse: sentence with synonym", _parse_detection("The product is a smartphone.") == "phone")
check("detect parse: notebook synonym", _parse_detection("notebook") == "laptop")
check("detect parse: noisy casing/punct", _parse_detection("  TABLET!! ") == "tablet")
check("detect parse: unknown falls back to other", _parse_detection("a mysterious object") == "other")
check("detect parse: empty falls back to other", _parse_detection("") == "other")

print("ALL PASS" if failures == 0 else f"{failures} FAILURE(S)")
sys.exit(0 if failures == 0 else 1)
