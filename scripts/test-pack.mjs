import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const scratch = mkdtempSync(join(tmpdir(), "paper-pack-"));
const consumer = join(scratch, "consumer");
const npm = process.env.npm_execpath;
const node = (args, cwd) =>
  execFileSync(process.execPath, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });

try {
  const [pack] = JSON.parse(
    node(
      [npm, "pack", "--json", "--pack-destination", scratch],
      "packages/paper",
    ),
  );
  const paths = pack.files.map((file) => file.path);
  for (const file of [
    "LICENSE",
    "README.md",
    "package.json",
    "dist/index.js",
    "dist/index.d.ts",
  ]) {
    assert.ok(paths.includes(file), `Missing ${file}`);
  }
  for (const file of paths) {
    assert.match(
      file,
      /^(LICENSE|README\.md|package\.json|dist\/[\w/-]+\.(js|d\.ts))$/,
    );
  }

  cpSync("scripts/consumer", consumer, { recursive: true });
  writeFileSync(
    join(consumer, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  node(
    [
      npm,
      "install",
      "--offline",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      join(scratch, pack.filename),
    ],
    consumer,
  );
  node([resolve("node_modules/typescript/bin/tsc"), "-p", "."], consumer);
  node(["run.mjs"], consumer);
  console.log(
    `${pack.id} (${paths.length} files, ${pack.size} bytes): strict TypeScript, Node ESM and worker passed`,
  );
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
