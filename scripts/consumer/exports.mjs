import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const name = "@takazudo/zudo-pgen-paper";
const root = resolve("node_modules", name);
const manifest = JSON.parse(
  readFileSync(resolve(root, "package.json"), "utf8"),
);
for (const [key, target] of Object.entries(manifest.exports)) {
  assert.equal(
    fileURLToPath(import.meta.resolve(name + key.slice(1))),
    resolve(root, target.default),
  );
}
assert.throws(() => import.meta.resolve(name + "/dist/index.js"), {
  code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
});
