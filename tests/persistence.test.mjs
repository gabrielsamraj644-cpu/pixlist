// Unit tests for persistent-history storage helpers.
// Run from the repo root:  node tests/persistence.test.mjs

import {
  dataUrlToFile,
  parseStoredHistory,
  serializeHistory,
} from "../frontend/src/persistence.ts";

let failures = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"} ${name} ${extra}`);
  if (!cond) failures += 1;
}

const entry = {
  id: "123-abc",
  listing: {
    productName: "Dell G7 Laptop",
    shortDescription: "s",
    detailedDescription: "d",
    category: "Electronics",
    keyFeatures: ["Red backlit keyboard"],
    keywords: "laptop",
    suggestedPrice: "₹45,000 - ₹55,000 INR",
    suggestedPriceNote: "AI estimate",
  },
  exportText: "PRODUCT LISTING",
  generatedAt: 1700000000000,
  details: undefined,
  photoDataUrls: ["data:image/jpeg;base64,/9j/abc"],
};

const roundTrip = parseStoredHistory(serializeHistory([entry]));
check("round-trip preserves entry", roundTrip.length === 1 && roundTrip[0].id === "123-abc" && roundTrip[0].listing.productName === "Dell G7 Laptop");
check("round-trip preserves photos", roundTrip[0]?.photoDataUrls?.[0] === "data:image/jpeg;base64,/9j/abc");
check("null input -> []", parseStoredHistory(null).length === 0);
check("malformed JSON -> []", parseStoredHistory("{not json").length === 0);
check("non-array JSON -> []", parseStoredHistory('{"a":1}').length === 0);
check("entry without listing filtered", parseStoredHistory(JSON.stringify([{ id: "x", generatedAt: 1, exportText: "", photoDataUrls: [] }])).length === 0);
check("non-string photo urls filtered", parseStoredHistory(JSON.stringify([{ ...entry, photoDataUrls: ["data:,a", 42, null] }]))[0].photoDataUrls.length === 1);

const PNG_1PX =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";
const file = await dataUrlToFile(PNG_1PX, "dot.png");
check("dataUrlToFile revives a File", file.name === "dot.png" && file.size > 0 && file.type === "image/png");

console.log(failures === 0 ? "ALL PASS" : `${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
