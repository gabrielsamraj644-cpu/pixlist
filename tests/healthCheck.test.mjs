// Unit tests for the Listing Health Check scoring engine.
// Run from the repo root:  node tests/healthCheck.test.mjs
// Uses Node's built-in TypeScript type-stripping (Node >= 22.6); no test framework needed.

import { evaluateListingHealth } from "../frontend/src/healthCheck.ts";

let failures = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"} ${name} ${extra}`);
  if (!cond) failures += 1;
}

const good = {
  productName: "Men's Olive Cotton Field Jacket - Size L",
  shortDescription:
    "Lightweight olive cotton jacket with a relaxed fit, button front closure, and four pockets. Fits true to size.",
  detailedDescription:
    "A relaxed-fit field jacket in olive cotton canvas with a button front and pointed collar. " +
    "Two chest pockets with flaps and two lower welt pockets give four storage spots without bulk. " +
    "Ribbed cuffs keep the sleeves in place. Shell is 100% cotton; lining is unbranded. Listed in like new condition.",
  category: "Clothing",
  keyFeatures: [
    "100% cotton shell",
    "Button front closure",
    "Four pockets including two chest pockets",
    "Ribbed cuffs",
  ],
  keywords: "mens jacket, olive jacket, cotton jacket, field jacket, casual jacket, size large",
  suggestedPrice: "$25 - $35 USD",
  suggestedPriceNote: "AI estimate based on category and visible material; adjust for your market.",
};

const rGood = evaluateListingHealth(good, { condition: "Like new" });
check("good listing scores >=90", rGood.score >= 90, `score=${rGood.score} grade=${rGood.grade}`);
check("good listing has no issues", rGood.issues.length === 0, JSON.stringify(rGood.issues.map((i) => i.id)));

const weak = {
  productName: "",
  shortDescription: "Nice jacket in like new condition, perfect condition honestly",
  detailedDescription: "",
  category: "",
  keyFeatures: ["Premium quality must-have jacket", "Premium quality must-have jacket"],
  keywords: "jacket, jacket",
  suggestedPrice: "",
  suggestedPriceNote: "",
};
const rWeak = evaluateListingHealth(weak);
check("weak listing scores <55", rWeak.score < 55, `score=${rWeak.score} grade=${rWeak.grade}`);
check("weak: first issue is a fail", rWeak.issues[0]?.status === "fail", rWeak.issues[0]?.id);
check("weak: title fail flagged", rWeak.issues.some((i) => i.id === "title-present" && i.status === "fail"));
check("weak: hype flagged", rWeak.issues.some((i) => i.id === "hype-phrases"));
check("weak: ungrounded condition flagged", rWeak.issues.some((i) => i.id === "condition-claims" && i.status === "warn"));
check("weak: duplicate keywords flagged", rWeak.issues.some((i) => i.id === "keywords-duplicate"));
check("weak: duplicate features flagged", rWeak.issues.some((i) => i.id === "features-duplicate"));

const sampleWeak = {
  productName: "Nice jacket",
  shortDescription: "A nice jacket for sale.",
  detailedDescription: "It is a jacket that you can wear.",
  category: "Clothing",
  keyFeatures: ["Nice jacket", "Looks great"],
  keywords: "",
  suggestedPrice: "$50 USD",
  suggestedPriceNote: "",
};
const rSample = evaluateListingHealth(sampleWeak, {
  condition: "",
  brand: "",
  model: "",
  size: "M",
  colour: "Black",
});
check("sample weak listing scores 35-60", rSample.score >= 35 && rSample.score <= 60, `score=${rSample.score} grade=${rSample.grade}`);
check("sample weak: keywords fail flagged", rSample.issues.some((i) => i.id === "keywords-count" && i.status === "fail"));
check("sample weak: condition-stated warn flagged", rSample.issues.some((i) => i.id === "condition-stated" && i.status === "warn"));
check("sample weak: title specificity warn flagged", rSample.issues.some((i) => i.id === "title-specificity"));

const grounded = evaluateListingHealth(
  { ...good, detailedDescription: good.detailedDescription + " Listed in like new condition." },
  { condition: "Like new" },
);
check("condition allowed when seller provided it", grounded.checks.find((c) => c.id === "condition-claims")?.status === "pass");

const ungrounded = evaluateListingHealth({
  ...good,
  detailedDescription: good.detailedDescription + " Listed in like new condition.",
});
check("same wording warns without seller condition", ungrounded.checks.find((c) => c.id === "condition-claims")?.status === "warn");

const stuffed = { ...good, keywords: "a,b,c,d,e,f,g,h,i,j,k" };
check("11 keywords warns (stuffing)", evaluateListingHealth(stuffed).checks.find((c) => c.id === "keywords-count")?.status === "warn");

const laptopNoSpecs = {
  productName: "Dell G7 Gaming Laptop",
  shortDescription: "Dell gaming laptop with red backlit keyboard and large display.",
  detailedDescription:
    "A Dell gaming laptop in fair condition with a red backlit keyboard, large touchpad and a clear bright screen that powers on cleanly.",
  category: "Electronics",
  keyFeatures: ["Red backlit keyboard", "Large touchpad", "Dell logo bezel"],
  keywords: "dell laptop, gaming laptop, red backlit, backlit keyboard, dell g7, used laptop",
  suggestedPrice: "₹45,000 - ₹55,000 INR",
  suggestedPriceNote: "AI estimate based on the photos provided.",
};
const rNoSpecs = evaluateListingHealth(laptopNoSpecs, { condition: "Fair" });
check("laptop without specs: -3 each (88)", rNoSpecs.score === 88, `score=${rNoSpecs.score} issues=${rNoSpecs.issues.map((i) => i.id).join(",")}`);
check("laptop: spec suggestions show +3", rNoSpecs.issues.some((i) => i.id === "spec-ram" && i.suggestion === "Add RAM: +3") && rNoSpecs.issues.some((i) => i.id === "spec-storage" && i.suggestion === "Add Storage: +3"));
const rWithSpecs = evaluateListingHealth(laptopNoSpecs, {
  condition: "Fair",
  processor: "Intel i7-10750H",
  ram: "16 GB",
  storage: "512 GB SSD",
  gpu: "RTX 2070",
});
check("laptop with specs in details: back to 100", rWithSpecs.score === 100, `score=${rWithSpecs.score} issues=${rWithSpecs.issues.map((i) => i.id).join(",")}`);
check("laptop G7 in title: model-name passes", rWithSpecs.checks.find((c) => c.id === "model-name")?.status === "pass");

// Generic form (no model anywhere) -> -3 with the exact suggestion.
const genericLaptop = {
  ...laptopNoSpecs,
  productName: "Dell gaming laptop with red backlit keyboard",
  keywords: "dell laptop, gaming laptop, red backlit, backlit keyboard, used laptop, gaming",
};
const allSpecs = { condition: "Fair", processor: "Intel i7-10750H", ram: "16 GB", storage: "512 GB SSD", gpu: "RTX 2070" };
const rGeneric = evaluateListingHealth(genericLaptop, allSpecs);
check("generic laptop: model-name warns -3 (97)", rGeneric.score === 97 && rGeneric.issues.some((i) => i.id === "model-name" && i.suggestion === "Add model name: +3"), `score=${rGeneric.score} issues=${rGeneric.issues.map((i) => i.id).join(",")}`);
const rGenericModel = evaluateListingHealth(genericLaptop, { ...allSpecs, model: "G7 15" });
check("seller-provided model: model-name passes", rGenericModel.checks.find((c) => c.id === "model-name")?.status === "pass");

// Mangled triple price: not a clean range, and Health shows it normalised.
const rMangled = evaluateListingHealth({ ...good, suggestedPrice: "₹35,000 - 43,750 INR - ₹55,000 INR" }, { condition: "Like new" });
check("mangled price: price-range warns", rMangled.checks.find((c) => c.id === "price-range")?.status === "warn");
check("mangled price: health detail normalised", rMangled.checks.find((c) => c.id === "price-present")?.detail === "₹35,000 – ₹55,000 INR", rMangled.checks.find((c) => c.id === "price-present")?.detail);

console.log(failures === 0 ? "ALL PASS" : `${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
