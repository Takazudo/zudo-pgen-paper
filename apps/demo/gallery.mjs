import { lstat, mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import {
  buildDrawing,
  parseDrawing,
  GUEST_LIMITS,
} from "@takazudo/zudo-pgen-paper";
import { format } from "prettier";
import { example, parameters } from "./src/templates.ts";
import { categories, validateCategory } from "./src/gallery/types.ts";

// Only bundled, reviewed functions can run on the build host.
const modules = {
  layout: () => import("./src/gallery/layout.ts"),
  wayfinding: () => import("./src/gallery/wayfinding.ts"),
  charts: () => import("./src/gallery/charts.ts"),
  craft: () => import("./src/gallery/craft.ts"),
  time: () => import("./src/gallery/time.ts"),
  space: () => import("./src/gallery/space.ts"),
  nature: () => import("./src/gallery/nature.ts"),
  signals: () => import("./src/gallery/signals.ts"),
  play: () => import("./src/gallery/play.ts"),
  identity: () => import("./src/gallery/identity.ts"),
};

export async function* loadWorks() {
  const files = new Set();
  for (const entry of await readdir(
    new URL("./src/gallery/", import.meta.url),
    { withFileTypes: true },
  )) {
    if (entry.name === "types.ts" || entry.name === "client.ts") continue;
    if (
      !entry.isFile() ||
      !entry.name.endsWith(".ts") ||
      !Object.hasOwn(modules, entry.name.slice(0, -3))
    )
      throw new Error(`Unexpected gallery file: ${entry.name}`);
    files.add(entry.name);
  }
  for (const [slug, load] of Object.entries(modules)) {
    if (!files.has(slug + ".ts"))
      throw new Error(`Missing gallery category: ${slug}`);
    const { works } = await load();
    if (!Array.isArray(works) || works.length !== 10)
      throw new Error(`Invalid category: ${slug}`);
    const byId = new Map(works.map((work) => [work.id, work]));
    const ordered = categories[slug].ids.map((suffix) =>
      byId.get(`pg-${slug}-${suffix}`),
    );
    validateCategory({ slug, works: ordered });
    yield { slug, works: ordered };
  }
}

export async function formatSource(work) {
  if (typeof work.draw !== "function")
    throw new Error(`${work.id}: missing draw`);
  const source = (
    await format(work.draw.toString(), { parser: "babel", printWidth: 42 })
  ).trim();
  if (
    !/^function draw\(p, g\) \{/.test(source) ||
    Buffer.byteLength(source) > GUEST_LIMITS.maxSourceBytes
  )
    throw new Error(`${work.id}: invalid or oversized draw source`);
  return source;
}

export function thumbnail(work) {
  const input = parameters(work, example[work.kind]);
  const drawing = parseDrawing(
    buildDrawing(work.draw, input, GUEST_LIMITS),
    GUEST_LIMITS,
  );
  if (
    !drawing.commands.length ||
    Buffer.byteLength(JSON.stringify(drawing)) > GUEST_LIMITS.maxOutputBytes
  )
    throw new Error(`${work.id}: empty or oversized drawing`);
  return drawing;
}

export async function prepareGallery() {
  const output = new URL("./public/works/", import.meta.url);
  const index = [];
  const files = new Map();
  for await (const { slug, works } of loadWorks()) {
    const entries = [];
    const summaries = [];
    for (const work of works) {
      const { id, name, ja, useEn, useJa, count, kind, palette } = work;
      summaries.push({ id, name, ja, useEn, useJa, count, kind, palette });
      entries.push({
        id,
        source: await formatSource(work),
        drawing: thumbnail(work),
      });
    }
    index.push({ slug, works: summaries });
    files.set(slug + ".json", entries);
  }
  if (
    index.length !== 10 ||
    new Set(index.flatMap(({ works }) => works.map(({ id }) => id))).size !==
      100
  )
    throw new Error("Expected ten categories with 100 unique works");
  files.set("index.json", index);
  await mkdir(output, { recursive: true });
  if (!(await lstat(output)).isDirectory())
    throw new Error("Invalid gallery output directory");
  // Only this generated directory belongs to the gallery. Reject foreign entries.
  for (const entry of await readdir(output, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".json"))
      throw new Error(`Unexpected gallery output: ${entry.name}`);
    if (!files.has(entry.name))
      await unlink(new URL(encodeURIComponent(entry.name), output));
  }
  // Root format checks also visit generated files under the app's public directory.
  for (const [name, data] of files)
    await writeFile(
      new URL(name, output),
      await format(JSON.stringify(data), { parser: "json" }),
    );
}
