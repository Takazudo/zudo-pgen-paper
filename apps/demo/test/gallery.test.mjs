import assert from "node:assert/strict";
import test from "node:test";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { categories, validateCategory } from "../src/gallery/types.ts";
import { formatSource, loadWorks, thumbnail } from "../gallery.mjs";
import { example } from "../src/templates.ts";
import { runWork } from "./gallery-helpers.mjs";

test("installed categories are complete, with unique IDs and valid source and drawing", async () => {
  const ids = new Set();
  for await (const { works } of loadWorks()) {
    for (const work of works) {
      assert.ok(!ids.has(work.id));
      ids.add(work.id);
      await formatSource(work);
      thumbnail(work);
    }
  }
  assert.equal(Object.keys(categories).length, 10);
  if (ids.size < 100)
    await assert.rejects(Array.fromAsync(loadWorks({ complete: true })));
  else
    assert.equal(
      (await Array.fromAsync(loadWorks({ complete: true }))).length,
      10,
    );
});

test("rejects unexpected paths, missing, duplicate, misclassified and malformed rows", async () => {
  const slug = "layout";
  const works = categories.layout.ids.map((suffix, i) => ({
    id: "pg-layout-" + suffix,
    name: "Name",
    ja: "題名",
    useEn: "Use",
    useJa: "用途",
    kind: i < 6 ? "box" : i < 8 ? "pen" : "pair",
    palette: "Milk",
    count: 2,
  }));
  validateCategory({ slug, works });
  for (const patch of [
    { id: works[1].id },
    { id: "unknown" },
    { kind: "pen" },
    { count: 1 },
    { count: 65 },
    { count: 3.2 },
    { palette: "Other" },
    { name: " " },
    { ja: "" },
    { useJa: null },
    { useEn: "" },
  ])
    assert.throws(() =>
      validateCategory({
        slug,
        works: [{ ...works[0], ...patch }, ...works.slice(1)],
      }),
    );
  assert.throws(() => validateCategory({ slug: "../layout", works }));
  assert.throws(() => validateCategory({ slug, works: works.slice(1) }));
  assert.throws(() => validateCategory({ slug, works: [...works, works[0]] }));
  await assert.rejects(formatSource({ ...works[0], draw: () => {} }));
  assert.throws(() => thumbnail({ ...works[0], draw: function draw() {} }));
});

test("the helper runs formatted source in isolation and reports the failing work and code", async () => {
  const work = {
    id: "test",
    kind: "box",
    count: 2,
    palette: "Milk",
    draw: function draw(p, g) {
      p.rect(g.box);
    },
  };
  assert.deepEqual(await runWork(work, example.box), thumbnail(work));
  await assert.rejects(
    runWork(work, example.box, { count: 0 }),
    /test INVALID_INPUT/,
  );
  await assert.rejects(
    runWork({
      ...work,
      draw: function draw(p, g) {
        p.rect(g.box);
        throw Error();
      },
    }),
    /test EXECUTION_FAILED/,
  );
  assert.deepEqual(await runWork(work, example.box), thumbnail(work));
});

test("builds reconcile only their own files and never skip errors in present modules", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "paper-gallery-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, "src/gallery"), { recursive: true });
  for (const file of [
    "gallery.mjs",
    "package.json",
    "src/gallery/types.ts",
    "src/templates.ts",
  ])
    await cp(new URL("../" + file, import.meta.url), join(dir, file));
  await symlink(
    new URL("../../../node_modules", import.meta.url),
    join(dir, "node_modules"),
    "dir",
  );
  const { prepareGallery } = await import(
    pathToFileURL(join(dir, "gallery.mjs"))
  );
  const out = join(dir, "public/works");
  await prepareGallery();
  await writeFile(join(out, "old.json"), "stale");
  await writeFile(join(dir, "public/keep.json"), "outside");
  await prepareGallery();
  assert.deepEqual(await readdir(out), ["index.json"]);
  assert.deepEqual(JSON.parse(await readFile(join(out, "index.json"))), []);
  assert.equal(
    await readFile(join(dir, "public/keep.json"), "utf8"),
    "outside",
  );
  const extra = join(dir, "src/gallery/other.ts");
  await writeFile(extra, "");
  await assert.rejects(prepareGallery(), /Unexpected gallery file/);
  await rm(extra);
  await writeFile(join(dir, "src/gallery/layout.ts"), 'import "./missing.ts"');
  await assert.rejects(prepareGallery(), /missing.ts/);
});
