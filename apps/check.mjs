import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { DRAWING_VERSION, parseDrawing } from "@takazudo/zudo-pgen-paper";
import { signal } from "@takazudo/zfb/zudo-react";

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
assert.equal(read("./docs/dist/paper.json").drawingVersion, DRAWING_VERSION);
const drawing = signal(parseDrawing(read("./demo/dist/example.json")));
assert.equal(drawing.value.commands[0].type, "ellipse");

// Both static sites serve the self-contained guest worker under the policy
// documented in EXECUTION.md. Only the demo hashes its worker filename.
const policy =
  "Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'";
for (const [site, route] of [
  ["docs", "/dist/playground-worker.js"],
  ["demo", "/assets/client/paper-worker-*.js"],
]) {
  const dist = new URL(`./${site}/dist/`, import.meta.url);
  assert.equal(globSync(route.slice(1), { cwd: dist }).length, 1, route);
  const headers = new URL("_headers", dist);
  assert.equal(
    readFileSync(headers, "utf8").trimEnd(),
    `${route}\n  ${policy}`,
  );
}
