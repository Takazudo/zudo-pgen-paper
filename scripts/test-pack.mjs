import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  cpSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  checkManifest,
  checkWorkspace,
  readJSON,
  packageName,
} from "./release/package.mjs";

const npm = (args, cwd = ".") =>
  execFileSync("npm", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
const scratch = mkdtempSync(join(tmpdir(), "paper-pack-"));
const consumer = join(scratch, "consumer");
const stage = join(scratch, "package");

try {
  npm(["run", "build:package"]);
  const manifest = checkWorkspace();
  // Normalize only a private copy. Git checkout and builder umasks may differ.
  mkdirSync(stage);
  for (const file of ["LICENSE", "README.md", "package.json", "dist"]) {
    cpSync(join("packages/paper", file), join(stage, file), {
      recursive: true,
    });
  }
  const paths = [];
  for (const path of readdirSync(stage, { recursive: true })) {
    const file = join(stage, path);
    const stat = lstatSync(file);
    assert.ok(stat.isFile() || stat.isDirectory(), path);
    chmodSync(file, stat.isDirectory() ? 0o755 : 0o644);
    if (stat.isFile()) paths.push(path);
  }
  checkManifest(manifest, paths);
  function pack() {
    const [result] = JSON.parse(
      npm(
        ["pack", "--ignore-scripts", "--json", "--pack-destination", scratch],
        stage,
      ),
    );
    assert.equal(result.id, packageName + "@" + manifest.version);
    assert.deepEqual(result.files.map((f) => f.path).sort(), paths.sort());
    assert.ok(result.files.every((f) => f.mode === 0o644));
    const tarball = join(scratch, result.filename);
    const bytes = readFileSync(tarball);
    const integrity =
      "sha512-" + createHash("sha512").update(bytes).digest("base64");
    assert.equal(result.integrity, integrity);
    return { tarball, integrity, bytes };
  }
  const first = pack();
  const { tarball, integrity, bytes } = pack();
  assert.deepEqual(bytes, first.bytes);

  cpSync("scripts/consumer", consumer, { recursive: true });
  writeFileSync(
    join(consumer, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  npm(
    [
      "install",
      "--offline",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      tarball,
    ],
    consumer,
  );
  const installed = join(consumer, "node_modules", packageName);
  assert.deepEqual(readJSON(join(installed, "package.json")), manifest);
  for (const path of paths)
    assert.deepEqual(
      readFileSync(join(installed, path)),
      readFileSync(join(stage, path)),
      path,
    );
  for (const args of [
    [resolve("node_modules/typescript/bin/tsc"), "-p", "."],
    ["exports.mjs"],
    ["run.mjs"],
  ])
    execFileSync(process.execPath, args, { cwd: consumer, stdio: "inherit" });
  console.log(
    packageName,
    manifest.version,
    paths.length,
    "files",
    bytes.length,
    "bytes",
    integrity,
  );
  if (process.argv[2]) writeFileSync(process.argv[2], bytes);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
