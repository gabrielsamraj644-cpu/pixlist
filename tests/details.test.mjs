// Unit tests for seller-details handling (details.ts).
// Run from the repo root:  node tests/details.test.mjs

import {
  buildDetailsText,
  detailStatus,
  EMPTY_DETAILS,
  fieldsForType,
  normaliseDetails,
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

console.log(failures === 0 ? "ALL PASS" : `${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
