import assert from "node:assert/strict";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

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
