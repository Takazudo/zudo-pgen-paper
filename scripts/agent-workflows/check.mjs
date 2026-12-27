import assert from "node:assert/strict";
import {
  existsSync,
  realpathSync,
  statSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { parse } from "yaml";
import { join, resolve, relative } from "node:path";

export const names = [
  "l-release",
  "l-release-audit",
  "l-release-recover",
  "l-zudo-bump",
  "l-deps-bump",
];
function read(path) {
  assert(lstatSync(path).isFile(), path);
  return readFileSync(path, "utf8");
}

// Wrappers are checked byte-for-byte below. Discover additional registrations
// by declared YAML name, including entries reached through repository links.
function registrations(root) {
  const reserved = new Set([...names, "l-make-release"]);
  const active = new Set();
  function scan(path) {
    const real = realpathSync(path);
    const rel = relative(realpathSync(root), real);
    assert(
      rel !== ".." && !rel.startsWith("../"),
      "External skill link " + path,
    );
    if (statSync(path).isDirectory()) {
      assert(!active.has(real), "Circular skill link " + path);
      active.add(real);
      for (const entry of readdirSync(path)) scan(join(path, entry));
      active.delete(real);
    } else if (path.endsWith("/SKILL.md") && statSync(path).isFile()) {
      const text = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
      const header = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(
        text,
      );
      if (!header) return;
      const name = parse(header[1])?.name?.trim();
      if (!reserved.has(name)) return;
      const clients =
        name === "l-make-release"
          ? ["claude", "codex"]
          : ["agents", "claude", "grok"];
      assert(
        clients.some(
          (c) =>
            resolve(path) ===
            resolve(root, "." + c, "skills", name, "SKILL.md"),
        ),
        "duplicate registration " + name + " at " + path,
      );
    }
  }
  for (const client of [".agents", ".claude", ".codex", ".grok"]) {
    const dir = join(root, client, "skills");
    if (existsSync(dir)) scan(dir);
  }
}
export function check(root = ".", write = false) {
  function scopes(dir) {
    const entries = readdirSync(dir, { withFileTypes: true });
    if (
      dir === root ||
      entries.some((e) => ["AGENTS.md", "CLAUDE.md"].includes(e.name))
    ) {
      const common = read(join(dir, "AGENTS.md"));
      assert(
        common.trim() && !/^\s*@(?:.*\/)?(?:CLAUDE|AGENTS)\.md/im.test(common),
      );
      assert.equal(read(join(dir, "CLAUDE.md")), "@AGENTS.md\n");
      if (dir === root) for (const name of names) assert(common.includes(name));
    }
    for (const e of entries)
      if (
        e.isDirectory() &&
        ![
          ".git",
          "node_modules",
          "dist",
          "fixtures",
          "vendor",
          ".zfb",
          ".zfb-build",
        ].includes(e.name) &&
        !existsSync(join(dir, e.name, ".git"))
      )
        scopes(join(dir, e.name));
  }
  scopes(root);
  registrations(root);
  for (const target of names) {
    for (const dir of [".agents", ".agents/skills", ".agents/skills/" + target])
      assert(lstatSync(join(root, dir)).isDirectory());
    const source = ".agents/skills/" + target + "/SKILL.md";
    const body = read(join(root, source));
    assert(body.startsWith("---\nname: " + target + "\n"));
    assert(!body.includes("/SKILL.md"));
    const description = body.match(/^description: (.+)$/m)[1];
    assert(
      !lstatSync(join(root, ".codex/skills", target), {
        throwIfNoEntry: false,
      }),
    );
    for (const [client, name] of [
      ["claude", target],
      ["grok", target],
      ...(target === "l-release"
        ? [
            ["claude", "l-make-release"],
            ["codex", "l-make-release"],
          ]
        : []),
    ]) {
      let dir = root;
      for (const part of ["." + client, "skills", name]) {
        dir = join(dir, part);
        if (write && !existsSync(dir)) mkdirSync(dir);
        assert(lstatSync(dir).isDirectory());
      }
      const path = join(dir, "SKILL.md");
      const wrapper = [
        "---",
        "name: " + name,
        "description: " + description,
        "disable-model-invocation: true",
        "---",
        "",
        "Read [the canonical skill](../../../" +
          source +
          ") (repository root: `" +
          source +
          "`). Stop if missing. Follow it with all original arguments unchanged, including flags and quoting: `$ARGUMENTS`.",
        "",
      ].join("\n");
      if (write) {
        if (lstatSync(path, { throwIfNoEntry: false })) read(path);
        writeFileSync(path, wrapper);
      }
      assert.equal(read(path), wrapper, path);
    }
  }
}
if (import.meta.main) check(".", process.argv.includes("--write"));
