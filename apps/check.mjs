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

const brand = new URL("./brand/", import.meta.url);
const card = readFileSync(new URL("social-card.png", brand));
assert.equal(card.readUInt32BE(16), 1200);
assert.equal(card.readUInt32BE(20), 630);
for (const site of ["docs", "demo"]) {
  const dist = new URL(`./${site}/dist/`, import.meta.url);
  for (const asset of ["mark.svg", "social-card.png"]) {
    assert.deepEqual(
      readFileSync(new URL(asset, dist)),
      readFileSync(new URL(asset, brand)),
    );
  }
  const host = site === "docs" ? "zudo-pgen-paper" : "zudo-pgen-paper-demo";
  for (const page of site === "docs"
    ? ["index.html", "ja/index.html"]
    : ["index.html"]) {
    const html = readFileSync(new URL(page, dist), "utf8");
    assert.match(html, /<title>zudo-pgen-paper<\/title>/);
    const icon = html.match(/<link [^>]*rel="?icon"?[^>]*>/)?.[0];
    assert.ok(icon?.includes("/mark.svg"));
    const header = html.match(/<header\b.*?<\/header>/s)?.[0];
    assert.ok(
      header?.includes("/mark.svg") && header.includes("zudo-pgen-paper"),
    );
    const image = html.match(
      /<meta [^>]*property="?og:image"?(?=[\s>])[^>]*>/,
    )?.[0];
    assert.ok(image?.includes(`https://${host}.zudolab.dev/social-card.png`));
    assert.match(html, /<meta [^>]*summary_large_image[^>]*>/);
  }
}
