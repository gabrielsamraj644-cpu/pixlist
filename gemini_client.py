"""
Gemini AI client for Pixlist.

Handles all communication with the Google Gemini API (via the modern google-genai SDK)
for product analysis and listing generation.

This module is separate from the UI so the AI logic can be tested and maintained independently.
"""

from __future__ import annotations

import io
import os
import re
from typing import Optional

from dotenv import load_dotenv
from google import genai
from google.genai import types
from PIL import Image

# Load environment variables from .env file if present
load_dotenv()

# Configuration from environment
_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
_MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
_DEFAULT_TIMEOUT_SECONDS = 60

# Client instance cache
_client: Optional[genai.Client] = None


def _get_client() -> genai.Client:
    """Return a configured Gemini client, creating it once and caching it.

    Raises:
        ValueError: If GEMINI_API_KEY is missing or empty.
    """
    global _client

    if _client is not None:
        return _client

    if not _API_KEY:
        raise ValueError(
            "Gemini API key is not configured. "
            "Set GEMINI_API_KEY in your .env file or environment variables. "
            "Get a key from https://aistudio.google.com/apikey"
        )

    _client = genai.Client(api_key=_API_KEY)
    return _client


def generate_product_listing(
    image: Image.Image | list[Image.Image],
    prompt: Optional[str] = None,
    details: Optional[str] = None,
    currency: Optional[str] = None,
) -> dict:
    """Analyze a product image and generate a complete product listing.

    Args:
        image: One Pillow Image, or a list of Pillow Images of the same
            product (first = main view, rest = extra angles/details).
        prompt: Optional custom instruction prompt. Defaults to a comprehensive
            product listing generation prompt.
        details: Optional seller-provided specifications (condition, model,
            RAM/storage, age, etc.). Included in the default prompt so the copy
            and price estimate are grounded in known facts, not guesses.

    Returns:
        A dictionary with the generated listing fields:
            - product_name: Suggested product name
            - short_description: Brief product description (1-2 sentences)
            - detailed_description: Longer, professional product description
            - category: Product category
            - key_features: List of key features (list of strings)
            - keywords: Search keywords and tags (string, comma-separated)
            - suggested_price: Estimated selling price with currency
            - suggested_price_note: Note about the price being an estimate

    Raises:
        ValueError: If the API key is not configured.
        RuntimeError: If the Gemini API call fails.
    """
    client = _get_client()
    final_prompt = prompt if prompt else _build_listing_prompt(details, currency)

    # Accept a single image or several photos of the same item. The first
    # photo is the main view; extra photos show other angles or details.
    images = image if isinstance(image, list) else [image]
    if len(images) > 1:
        final_prompt += (
            f"\n\nMULTIPLE PHOTOS: The seller provided {len(images)} photos of "
            "the same item. The first photo is the main view; the rest show "
            "other angles or details. Use details from all photos, and do "
            "not describe them as different products or mention the photos "
            "themselves in the copy."
        )

    # Convert each image to bytes for the API
    parts = [
        types.Part.from_bytes(data=_image_to_bytes(img), mime_type="image/jpeg")
        for img in images
    ]
    parts.append(types.Part.from_text(text=final_prompt))

    # Build the content with the image(s) and text
    contents = [types.Content(parts=parts)]

    # Lower temperature keeps listings grounded in the photo and seller facts.
    generate_config = types.GenerateContentConfig(
        temperature=0.45,
        top_p=0.9,
    )

    try:
        response = client.models.generate_content(
            model=_MODEL_NAME,
            contents=contents,
            config=generate_config,
        )
    except Exception as exc:
        raise RuntimeError(
            f"Failed to generate product listing from Gemini: {exc}"
        ) from exc

    if not response.text:
        raise RuntimeError(
            "Gemini returned an empty response. Try a different image or check your API key and quota."
        )

    return _parse_listing_response(response.text)


# One currency-correct example per common currency, used in the prompt so the
# model never sees a mismatched currency in its own instructions.
_CURRENCY_EXAMPLES = {
    "USD": "$24.99 USD",
    "INR": "\u20b91,999 INR",
    "EUR": "\u20ac19.99 EUR",
    "GBP": "\u00a319.99 GBP",
    "AUD": "A$39.00 AUD",
    "CAD": "C$39.00 CAD",
    "SGD": "S$39.00 SGD",
    "AED": "AED 99",
}


def _build_listing_prompt(details: Optional[str] = None, currency: Optional[str] = None) -> str:
    """Build the default prompt for product listing generation.

    The prompt is deliberately strict about product focus and uncertainty:
    - describe the item being sold, not background objects or the photograph
    - never invent specs, materials, condition, or accessories
    - treat seller-provided details as authoritative over visual guesses
    - write natural marketplace copy without generic AI filler
    - price only from known facts, with explicit uncertainty when key facts
      are missing, and never imply live market research
    - output in the parseable structured format the backend expects
    """
    details_block = (
        details.strip()
        if details and details.strip()
        else "No seller details provided. Work from the photo only. Do not guess condition, specs, or accessories."
    )

    # Respect the seller's configured currency instead of guessing one.
    # An explicit per-request currency (UI switch) wins when it is a valid
    # three-letter code; anything else falls back to the configured default.
    requested = (currency or "").strip().upper()
    if len(requested) == 3 and requested.isalpha():
        currency = requested
    else:
        currency = os.getenv("DEFAULT_CURRENCY", "USD").strip().upper()
        if not currency.isalpha() or len(currency) > 8:
            currency = "USD"

    # Give the model a single, currency-correct example so it never copies a
    # different currency from the prompt into the estimate.
    currency_example = _CURRENCY_EXAMPLES.get(currency, f"1,999 {currency}")

    return f"""You are a careful product-listing writer for an online marketplace.

Your job is to describe the product being sold, not the photograph around it. A buyer should be able to read the listing and understand exactly what is offered, what is known, and what is not.

SELLER-PROVIDED DETAILS (authoritative):
{details_block}

CURRENCY: {currency}

INFORMATION RULES (highest priority):
- Identify the main product and ignore background objects, furniture, screens, wallpapers, packaging, loose cables, and decorations unless they are clearly part of what is being sold.
- Describe only characteristics that are clearly visible on the product or explicitly supplied by the seller.
- Never invent brand, model, processor, RAM, storage, dimensions, material, colour, age, condition, accessories, or defects.
- MODEL RULE: Include a specific model or series name (e.g. "G7", "G3", "iPhone 13", "Galaxy S22", "X200") in the title, descriptions, features, or keywords ONLY when that exact model text is clearly readable in the photo (printed branding, badge, or label) or the seller provided it. Never guess a model from the product's shape, design, colours, ports, stickers, or resemblance to a known product. A visible brand logo alone never justifies a model or series. When no model is readable or provided, use the generic form — visible/provided brand (if any) plus generic product type, e.g. "Dell gaming laptop", "Smartphone", "Running shoes".
- Never infer condition from how the product looks. Do not call it "like new", "excellent", "perfect", "mint", or similar unless the seller provided that condition.
- Seller-provided details override visual guesses. If the photo and the details disagree, trust the seller.
- Do not describe the photo itself. Never write "the image shows", "pictured on", "against a yellow background", or similar.
- If an important detail is unknown, do not fill it in. Mention it only where it matters, especially in PRICE_NOTE.
- Do not claim the item is tested, working, complete, or original unless the seller said so.

STYLE RULES:
- Write like a real marketplace seller, not a marketing brochure.
- Avoid generic filler and repetitive AI phrases such as "elevate your", "look no further", "perfect for", "whether you're", "this stunning", "must-have", "seamless", "unleash", and "premium quality".
- Avoid exaggerated claims such as "best in the market", "perfect condition", "high-end", or "top quality" unless the seller explicitly provided evidence.
- Keep the title specific and natural. Include brand only when provided or clearly readable, and a model/series only under the MODEL RULE above. Do not add condition to the title unless the seller provided it.
- Keep the short description to 1-2 buyer-focused sentences.
- Keep the detailed description to at most two short paragraphs. Focus on what the product is, its notable visible or provided features, and what is included only if provided. Do not repeat the same idea in different words.
- Key features must be concrete and non-duplicated. Use 3-6 bullets. At least half of the bullets must describe traits visible in the photo (shape, colour, parts, materials, controls, screen, ports, markings). Do not fill bullets by merely restating seller-provided fields such as brand, model, condition, or age — mention those in the title or descriptions when relevant instead.

PRICING RULES:
- Use {currency} and include the currency code or symbol in SUGGESTED_PRICE.
- Base the estimate on the product category, brand, model, specifications, age, and condition that are actually known.
- If important value drivers are missing, give a sensible range rather than a single precise number, and name the missing facts in PRICE_NOTE.
- Do not invent comparable listings, sold prices, market research, or "current market value".
- Do not use false precision. Round to sensible amounts.
- PRICE_NOTE must state that this is an AI-generated estimate, not verified market value, and that the seller should adjust it for their market, costs, condition, and platform fees. Name the most important unknown facts, or say the estimate is based on the details provided.

RETAIL / FMCG RULES (when the product is a packaged retail or FMCG item):
- Use only MRP, expiry/best-before, quantity/weight/volume, flavour or variant details that are clearly printed/visible or seller-provided. Never invent an MRP, expiry date, or quantity.
- If an MRP is provided, the price estimate should normally sit below it for an opened or used unit, without claiming any actual selling price or discount percentage as fact.
- Do not state health, nutrition, or benefit claims unless they are printed on the pack or provided by the seller.

OUTPUT FORMAT (exactly these fields, no extra commentary):

PRODUCT_NAME: <specific, natural marketplace title>

SHORT_DESCRIPTION: <1-2 sentences for search results>

DETAILED_DESCRIPTION: <one or two short paragraphs about the product>

CATEGORY: <broad marketplace category, e.g. Electronics, Clothing, Furniture, Home & Kitchen>

KEY_FEATURES:
- <concrete feature>
- <concrete feature>
- <concrete feature>

KEYWORDS: <5-10 relevant search terms, comma-separated>

SUGGESTED_PRICE: <estimate in {currency}, e.g. {currency_example}>

PRICE_NOTE: <brief honest note about the estimate and the most important unknowns>

Output ONLY the structured listing above.
"""


def _image_to_bytes(image: Image.Image) -> bytes:
    """Convert a Pillow Image to JPEG bytes for the Gemini API.

    RGBA/P modes are flattened to RGB for JPEG compatibility.
    """
    buf = io.BytesIO()
    if image.mode in ("RGBA", "P", "LA"):
        image = image.convert("RGB")
    image.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def _format_price_amount(amount: float, indian_grouping: bool) -> str:
    """Group an amount the Indian way (lakh/crore) when needed, else Western."""
    if not float(amount).is_integer():
        return f"{amount:,.2f}".rstrip("0").rstrip(".")
    value = int(amount)
    digits = str(abs(value))
    if not indian_grouping or len(digits) <= 3:
        grouped = f"{abs(value):,}"
    else:
        head, tail = digits[:-3], digits[-3:]
        parts: list[str] = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        grouped = ",".join(parts + [tail])
    return f"-{grouped}" if value < 0 else grouped


def _normalize_price(text: str) -> str:
    """Collapse an AI price string to ONE clean form.

    Two or more amounts (including mangled triples) become a single
    "₹MIN – ₹MAX INR" range; a lone amount stays a clean single price.
    Unparseable text is returned trimmed and unchanged.
    """
    raw = (text or "").strip()
    if not raw:
        return ""
    numbers = [
        float(match.replace(",", ""))
        for match in re.findall(r"\d[\d,]*(?:\.\d+)?", raw)
    ]
    numbers = [n for n in numbers if n > 0]
    if not numbers:
        return raw

    # (symbol prefix, code suffix, indian grouping) — first match wins.
    if re.search(r"₹|\bINR\b|\bRs\.?\b", raw, re.IGNORECASE):
        symbol, code, indian = "₹", "INR", True
    elif re.search(r"€|\bEUR\b", raw, re.IGNORECASE):
        symbol, code, indian = "€", "EUR", False
    elif re.search(r"£|\bGBP\b", raw, re.IGNORECASE):
        symbol, code, indian = "£", "GBP", False
    elif re.search(r"\bAED\b", raw, re.IGNORECASE):
        symbol, code, indian = "AED ", "", False
    elif re.search(r"\$|\bUSD\b", raw, re.IGNORECASE):
        symbol, code, indian = "$", "USD", False
    else:
        symbol, code, indian = "", "", True

    def amount(value: float) -> str:
        return f"{symbol}{_format_price_amount(value, indian)}"

    suffix = f" {code}" if code else ""
    if len(numbers) == 1:
        return f"{amount(numbers[0])}{suffix}"
    return f"{amount(min(numbers))} – {amount(max(numbers))}{suffix}"


def _parse_listing_response(raw_text: str) -> dict:
    """Parse the structured Gemini response into a dictionary of listing fields.

    The expected format is the one produced by _build_listing_prompt():
        PRODUCT_NAME: ...
        SHORT_DESCRIPTION: ...
        DETAILED_DESCRIPTION: ...
        CATEGORY: ...
        KEY_FEATURES:
        - ...
        KEYWORDS: ...
        SUGGESTED_PRICE: ...
        PRICE_NOTE: ...

    Returns a dictionary with all fields. Missing fields get sensible defaults.
    """
    lines = raw_text.strip().split("\n")

    result: dict[str, object] = {
        "product_name": "",
        "short_description": "",
        "detailed_description": "",
        "category": "",
        "key_features": [],
        "keywords": "",
        "suggested_price": "",
        "suggested_price_note": "",
    }

    current_field: Optional[str] = None
    current_lines: list[str] = []

    def _flush(field: Optional[str], lines: list[str]) -> None:
        nonlocal result
        if not field or not lines:
            return
        if field == "key_features":
            result[field] = [ln for ln in lines if ln]
        else:
            result[field] = lines

    for line in lines:
        stripped = line.strip()

        if not stripped:
            # Empty lines separate fields; flush the current one
            _flush(current_field, current_lines)
            current_field = None
            current_lines = []
            continue

        # Detect field headers
        if stripped.startswith("PRODUCT_NAME:"):
            _flush(current_field, current_lines)
            current_field = "product_name"
            current_lines = [stripped[len("PRODUCT_NAME:"):].strip()]
        elif stripped.startswith("SHORT_DESCRIPTION:"):
            _flush(current_field, current_lines)
            current_field = "short_description"
            current_lines = [stripped[len("SHORT_DESCRIPTION:"):].strip()]
        elif stripped.startswith("DETAILED_DESCRIPTION:"):
            _flush(current_field, current_lines)
            current_field = "detailed_description"
            current_lines = [stripped[len("DETAILED_DESCRIPTION:"):].strip()]
        elif stripped.startswith("CATEGORY:"):
            _flush(current_field, current_lines)
            current_field = "category"
            current_lines = [stripped[len("CATEGORY:"):].strip()]
        elif stripped.startswith("KEY_FEATURES:"):
            _flush(current_field, current_lines)
            current_field = "key_features"
            current_lines = []
        elif stripped.startswith("KEYWORDS:"):
            _flush(current_field, current_lines)
            current_field = "keywords"
            current_lines = [stripped[len("KEYWORDS:"):].strip()]
        elif stripped.startswith("SUGGESTED_PRICE:"):
            _flush(current_field, current_lines)
            current_field = "suggested_price"
            current_lines = [stripped[len("SUGGESTED_PRICE:"):].strip()]
        elif stripped.startswith("PRICE_NOTE:"):
            _flush(current_field, current_lines)
            current_field = "suggested_price_note"
            current_lines = [stripped[len("PRICE_NOTE:"):].strip()]
        elif current_field == "key_features" and stripped.startswith("- "):
            current_lines.append(stripped[2:].strip())
        elif current_field in (
            "product_name",
            "short_description",
            "detailed_description",
            "category",
            "suggested_price",
            "suggested_price_note",
        ) and stripped:
            current_lines.append(stripped)
        elif current_field == "keywords" and stripped:
            current_lines.append(stripped)
        else:
            # Belongs to the previous field as continuation (or ignore)
            if current_field in (
                "product_name",
                "short_description",
                "detailed_description",
                "category",
                "suggested_price",
                "suggested_price_note",
                "keywords",
            ):
                current_lines.append(stripped)

    _flush(current_field, current_lines)

    # Clean up: join multi-line fields, collapse whitespace
    for field in (
        "product_name",
        "short_description",
        "detailed_description",
        "category",
        "suggested_price",
        "suggested_price_note",
    ):
        if result[field]:
            result[field] = " ".join(result[field]).split("\n")[0].strip()

    # Price: collapse to one clean single/range form (never a mangled triple).
    if result["suggested_price"]:
        result["suggested_price"] = _normalize_price(str(result["suggested_price"]))

    # Keywords: join, dedupe-adjacent, clean
    if result["keywords"]:
        raw_kw = result["keywords"]
        if isinstance(raw_kw, list):
            raw_kw = " ".join(str(part) for part in raw_kw)
        kws = [k.strip() for k in raw_kw.replace("\n", ",").split(",") if k.strip()]
        # Remove duplicates while preserving order
        seen: set[str] = set()
        unique_kws: list[str] = []
        for k in kws:
            if k.lower() not in seen:
                seen.add(k.lower())
                unique_kws.append(k)
        result["keywords"] = ", ".join(unique_kws)

    # Features: ensure it's a clean list
    if result["key_features"]:
        result["key_features"] = [
            f.strip() for f in result["key_features"] if f.strip()
        ]

    return result


def _parse_detection(raw_text: str) -> str:
    """Map free model output to one detection key (first known token wins)."""
    tokens = re.findall(r"[a-z]+", (raw_text or "").lower())
    for token in tokens:
        if token in _DETECTION_SYNONYMS:
            return _DETECTION_SYNONYMS[token]
    return "other"


def detect_product_type(image) -> str:
    """First pass: classify the main product in the photo(s) with one word.

    Assistive only — the frontend uses the result to pick sensible detail
    fields before generation. Accepts one Pillow Image or a list (same item).
    Returns one of: laptop, phone, tablet, computer, electronics, clothing,
    furniture, home, retail, other.
    """
    client = _get_client()
    images = image if isinstance(image, list) else [image]
    prompt = (
        "Identify the main product shown in the photo(s). Reply with exactly "
        "one lowercase word from this list: laptop, phone, tablet, computer, "
        "electronics, clothing, furniture, home, retail, other. Reply with "
        "only that one word — no punctuation, no explanation."
    )
    parts = [
        types.Part.from_bytes(data=_image_to_bytes(img), mime_type="image/jpeg")
        for img in images
    ]
    parts.append(types.Part.from_text(text=prompt))
    try:
        response = client.models.generate_content(
            model=_MODEL_NAME,
            contents=[types.Content(parts=parts)],
            config=types.GenerateContentConfig(temperature=0.1, top_p=0.9),
        )
    except Exception as exc:
        raise RuntimeError(f"Failed to detect product type from Gemini: {exc}") from exc
    if not response.text:
        return "other"
    return _parse_detection(response.text)


_DETECTION_SYNONYMS = {
    "laptop": "laptop",
    "notebook": "laptop",
    "macbook": "laptop",
    "chromebook": "laptop",
    "phone": "phone",
    "smartphone": "phone",
    "mobile": "phone",
    "iphone": "phone",
    "tablet": "tablet",
    "ipad": "tablet",
    "computer": "computer",
    "desktop": "computer",
    "pc": "computer",
    "imac": "computer",
    "electronics": "electronics",
    "tv": "electronics",
    "television": "electronics",
    "camera": "electronics",
    "headphones": "electronics",
    "headphone": "electronics",
    "console": "electronics",
    "gadget": "electronics",
    "monitor": "electronics",
    "clothing": "clothing",
    "apparel": "clothing",
    "shoe": "clothing",
    "shoes": "clothing",
    "sneaker": "clothing",
    "sneakers": "clothing",
    "jacket": "clothing",
    "dress": "clothing",
    "shirt": "clothing",
    "furniture": "furniture",
    "chair": "furniture",
    "table": "furniture",
    "sofa": "furniture",
    "desk": "furniture",
    "shelf": "furniture",
    "cabinet": "furniture",
    "bed": "furniture",
    "home": "home",
    "kitchen": "home",
    "cookware": "home",
    "decor": "home",
    "garden": "home",
    "retail": "retail",
    "grocery": "retail",
    "groceries": "retail",
    "food": "retail",
    "beverage": "retail",
    "cosmetic": "retail",
    "cosmetics": "retail",
    "beauty": "retail",
    "snack": "retail",
    "snacks": "retail",
    "detergent": "retail",
    "fmcg": "retail",
    "other": "other",
}


def check_configuration() -> tuple[bool, str]:
    """Check whether the Gemini client can be configured.

    Returns:
        (is_configured: bool, message: str)
    """
    try:
        _get_client()
        return True, "Gemini API is configured and ready."
    except ValueError as exc:
        return False, str(exc)
    except Exception as exc:
        return False, f"Configuration check failed: {exc}"
