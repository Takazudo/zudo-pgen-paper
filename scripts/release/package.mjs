import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export const repository = "Takazudo/zudo-pgen-paper";
export const packageName = "@takazudo/zudo-pgen-paper";
export const apps = ["apps/docs", "apps/demo"];
export const readJSON = (path) => JSON.parse(readFileSync(path, "utf8"));

export function checkWorkspace() {
  const pkg = readJSON("packages/paper/package.json");
  const lock = readJSON("package-lock.json").packages;
  assert.equal(readJSON("package.json").private, true);
  assert.equal(lock["packages/paper"].version, pkg.version);
  assert.deepEqual(
    readFileSync("LICENSE"),
    readFileSync("packages/paper/LICENSE"),
  );
  for (const app of apps) {
    const manifest = readJSON(app + "/package.json");
    assert.equal(manifest.private, true);
    assert.equal(manifest.dependencies[packageName], pkg.version);
    assert.equal(lock[app].dependencies[packageName], pkg.version);
  }
  return pkg;
}

export function checkManifest(pkg, paths) {
  assert.equal(pkg.name, packageName);
  assert.equal(pkg.type, "module");
  assert.equal(pkg.license, "MIT");
  assert.ok(!pkg.private);
  assert.equal(
    pkg.repository.url,
    "git+https://github.com/" + repository + ".git",
  );
  assert.equal(pkg.repository.directory, "packages/paper");
  assert.deepEqual(pkg.publishConfig, { access: "public" });
  assert.deepEqual(pkg.files, ["dist"]);
  assert.equal(pkg.types, "./dist/index.d.ts");
  assert.equal(pkg.main, "./dist/index.js");
  assert.deepEqual(pkg.exports["."], { types: pkg.types, default: pkg.main });
  for (const name of ["preinstall", "install", "postinstall"])
    assert.ok(!pkg.scripts?.[name]);
  for (const p of paths)
    assert.match(
      p,
      /^(LICENSE|README\.md|package\.json|dist\/(?:[\w-]+\/)*[\w-]+\.(js|d\.ts))$/,
    );
  for (const [key, value] of Object.entries(pkg.exports)) {
    assert.match(key, /^\.(?:\/[\w-]+)*$/);
    assert.deepEqual(Object.keys(value), ["types", "default"]);
    for (const [target, ext] of [
      [value.types, ".d.ts"],
      [value.default, ".js"],
    ]) {
      assert.ok(
        target.startsWith("./dist/") &&
          target.endsWith(ext) &&
          paths.includes(target.slice(2)),
        "Invalid export " + key + " -> " + target,
      );
    }
  }
}
