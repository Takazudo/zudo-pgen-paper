import { ok } from "node:assert/strict";
import { readFileSync } from "node:fs";

const entries = JSON.parse(readFileSync("dist/search-index.json", "utf8"));
for (const prefix of ["", "/ja"]) {
  const url = prefix + "/docs/reference/api/";
  const page = entries.find((entry) => entry.url === url);
  for (const term of ["createGuestRunner", "UNSUPPORTED_VERSION", "CANCELLED"])
    ok(
      page?.body.includes(term),
      `Missing ${term} in search results for ${url}`,
    );
}
