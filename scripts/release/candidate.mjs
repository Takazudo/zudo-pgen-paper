import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { apps, checkWorkspace, packageName, readJSON } from "./package.mjs";

const file = "release-candidate.json";
const changelog = "CHANGELOG.md";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const save = (path, data) =>
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
export const digest = (path) =>
  "sha512-" + createHash("sha512").update(readFileSync(path)).digest("base64");
export function parts(version) {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  const values = version.split(".").map(Number);
  assert.ok(values.every(Number.isSafeInteger));
  return values;
}
export function compare(left, right) {
  const a = parts(left),
    b = parts(right);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}
export function next(current, mode, first) {
  const [major, minor, patch] = parts(current);
  const version =
    new Map([
      ["patch", [major, minor, patch + 1].join(".")],
      ["minor", [major, minor + 1, 0].join(".")],
      ["major", [major + 1, 0, 0].join(".")],
    ]).get(mode) ?? mode;
  assert.ok(
    compare(version, current) > 0 || (first && version === current),
    "Version must increase",
  );
  return version;
}

export function prepare(mode, notesPath) {
  assert.equal(git("status", "--porcelain"), "", "Use a clean checkout");
  const base = git("rev-parse", "HEAD");
  assert.equal(base, git("rev-parse", "origin/main"));
  const pkg = checkWorkspace();
  const version = next(pkg.version, mode, !existsSync(file));
  assert.equal(git("branch", "--show-current"), "release/" + version);
  const notes = readFileSync(notesPath, "utf8").trim();
  assert.ok(
    notes && !/^## /m.test(notes),
    "Supply notes with headings below level 2",
  );
  const previous = existsSync(changelog)
    ? readFileSync(changelog, "utf8")
    : "# Changelog\n";
  assert.ok(previous.startsWith("# Changelog\n"));
  const lock = readJSON("package-lock.json");
  pkg.version = version;
  lock.packages["packages/paper"].version = version;
  save("packages/paper/package.json", pkg);
  for (const app of apps) {
    const path = app + "/package.json",
      manifest = readJSON(path);
    manifest.dependencies[packageName] = version;
    lock.packages[app].dependencies[packageName] = version;
    save(path, manifest);
  }
  save("package-lock.json", lock);
  writeFileSync(
    changelog,
    "# Changelog\n\n## " +
      version +
      "\n\n" +
      notes +
      "\n" +
      previous.slice("# Changelog\n".length),
  );
  execFileSync("node_modules/.bin/prettier", ["--write", changelog], {
    stdio: "inherit",
  });
  const dir = mkdtempSync(join(tmpdir(), "paper-release-"));
  try {
    const archive = join(dir, "paper.tgz");
    execFileSync(process.execPath, ["scripts/test-pack.mjs", archive], {
      stdio: "inherit",
    });
    const candidate = { version, base, integrity: digest(archive) };
    save(file, candidate);
    execFileSync("node_modules/.bin/prettier", ["--write", file], {
      stdio: "inherit",
    });
    console.log(candidate);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function candidate(archive) {
  const { version, base, integrity } = readJSON(file);
  parts(version);
  assert.equal(checkWorkspace().version, version);
  assert.match(base, /^[0-9a-f]{40}$/);
  assert.match(integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
  if (archive) assert.equal(digest(archive), integrity);
  const [header, entry] = readFileSync(changelog, "utf8").split(/^## /m);
  assert.equal(header.trim(), "# Changelog");
  assert.ok(
    entry.startsWith(version + "\n") && entry.slice(version.length).trim(),
  );
  return {
    version,
    base,
    integrity,
    notes: entry.slice(version.length).trim(),
    tag: "v" + version,
  };
}
