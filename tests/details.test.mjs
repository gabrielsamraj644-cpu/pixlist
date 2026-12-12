// Unit tests for seller-details handling (details.ts).
// Run from the repo root:  node tests/details.test.mjs

import {
  buildDetailsText,
  DETECTION_LABELS,
  detailStatus,
  EMPTY_DETAILS,
  extractDetectedDetails,
  fieldsForType,
  inferProductType,
  normaliseDetails,
  productTypeForDetection,
} from "../frontend/src/details.ts";

let failures = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"} ${name} ${extra}`);
  if (!cond) failures += 1;
}

const computing = {
  ...EMPTY_DETAILS,
  productType: "auto",
  condition: "Fair",
  brand: "Dell",
  model: "G7 7500",
  processor: "Intel Core i7-10750H",
  gpu: "NVIDIA GTX 1660 Ti",
  ram: "16 GB",
  storage: "512 GB SSD",
};

const autoText = buildDetailsText(computing);
check("auto: RAM included in prompt text", autoText.includes("RAM: 16 GB"), autoText);
check("auto: storage included", autoText.includes("Storage: 512 GB SSD"));
check("auto: CPU included", autoText.includes("Processor: Intel Core i7-10750H"));
check("auto: GPU included", autoText.includes("GPU / graphics: NVIDIA GTX 1660 Ti"));

const elecText = buildDetailsText({ ...computing, productType: "electronics" });
check("electronics: RAM appears exactly once", (elecText.match(/RAM:/g) || []).length === 1, elecText);
check("electronics: GPU appears exactly once", (elecText.match(/GPU \/ graphics:/g) || []).length === 1);

check("electronics fields include gpu", fieldsForType("electronics").includes("gpu"));
check("normalise preserves gpu", normaliseDetails({ gpu: "RTX 4060" }).gpu === "RTX 4060");

const status = detailStatus({ ...computing, productType: "electronics" }, "Electronics");
check("status: GPU known when filled", status.known.includes("GPU / graphics"), JSON.stringify(status));
const statusMissing = detailStatus(EMPTY_DETAILS, "Electronics");
check("status(auto->electronics): GPU listed missing when empty", statusMissing.missing.includes("GPU / graphics"), JSON.stringify(statusMissing));

const retail = {
  ...EMPTY_DETAILS,
  productType: "retail",
  brand: "Amul",
  model: "Gold Milk 500ml",
  quantity: "500 ml",
  mrp: "₹28",
  expiry: "Exp 08/2027",
};
check("retail fields include mrp/expiry/quantity", ["mrp", "expiry", "quantity"].every((f) => fieldsForType("retail").includes(f)));
const retailText = buildDetailsText(retail);
check("retail: MRP line in prompt text", retailText.includes("MRP / printed price: ₹28"), retailText);
check("retail: expiry line in prompt text", retailText.includes("Expiry / best before: Exp 08/2027"));
check("retail: quantity line in prompt text", retailText.includes("Quantity / weight: 500 ml"));
check("retail: model labelled as Variant / pack", retailText.includes("Variant / pack: Gold Milk 500ml") && !retailText.includes("Model / variant:"), retailText);
check("infer: grocery category -> retail", inferProductType("Grocery & Household Supplies") === "retail");
check("normalise preserves mrp", normaliseDetails({ mrp: "₹99" }).mrp === "₹99");

check("detect: laptop -> electronics", productTypeForDetection("laptop") === "electronics");
check("detect: phone -> electronics", productTypeForDetection("phone") === "electronics");
check("detect: tablet -> electronics", productTypeForDetection("tablet") === "electronics");
check("detect: computer -> electronics", productTypeForDetection("computer") === "electronics");
check("detect: retail -> retail", productTypeForDetection("retail") === "retail");
check("detect: clothing -> clothing", productTypeForDetection("clothing") === "clothing");
check("detect: unknown -> other", productTypeForDetection("spaceship") === "other");
check("detect: laptop label", DETECTION_LABELS.laptop === "Laptop");

const dellListing = {
  productName: "Dell G7 7500 Gaming Laptop",
  shortDescription: "Black gaming laptop with red backlit keyboard.",
  detailedDescription: "",
  category: "Electronics",
  keyFeatures: ["Red backlit keyboard"],
  keywords: "laptop",
  suggestedPrice: "",
  suggestedPriceNote: "",
};
const extractedDell = extractDetectedDetails(dellListing, EMPTY_DETAILS);
check("prefill: type from category", extractedDell.productType === "electronics", JSON.stringify(extractedDell));
check("prefill: known brand from title", extractedDell.brand === "Dell");
check("prefill: colour from copy", extractedDell.colour === "Black");
check("prefill: no invented model", extractedDell.model === undefined);

const explicit = extractDetectedDetails(
  { ...dellListing, productName: "Wireless headphones", category: "Electronics", keyFeatures: ["Brand: Sony", "Model: WH-1000XM5"] },
  EMPTY_DETAILS,
);
check("prefill: Brand:/Model: features win", explicit.brand === "Sony" && explicit.model === "WH-1000XM5", JSON.stringify(explicit));
check("prefill: seller values never overwritten", extractDetectedDetails(dellListing, { ...EMPTY_DETAILS, brand: "HP" }).brand === undefined);
check("prefill: vague listing invents nothing", (() => { const f = extractDetectedDetails({ ...dellListing, productName: "Nice jacket", category: "Clothing", shortDescription: "", keyFeatures: [] }, EMPTY_DETAILS); return f.brand === undefined && f.colour === undefined; })());

console.log(failures === 0 ? "ALL PASS" : `${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
