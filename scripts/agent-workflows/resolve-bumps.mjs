import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

export function inventory(root) {
  const locks = [],
    manifests = [],
    manual = [];
  function walk(dir, lock) {
    const children = readdirSync(dir, { withFileTypes: true });
    if (dir !== root && children.some((e) => e.name === ".git")) return;
    const entries = children.filter((e) => !e.isSymbolicLink());
    for (const e of entries) {
      if (!e.isFile()) continue;
      if (
        [
          "pnpm-lock.yaml",
          "yarn.lock",
          "bun.lock",
          "npm-shrinkwrap.json",
        ].includes(e.name)
      )
        throw Error("Review manager for " + dir);
      if (e.name === "package-lock.json") {
        JSON.parse(readFileSync(join(dir, e.name), "utf8"));
        lock = dir;
        locks.push(dir);
      }
      if (/^(ZUDO_DEPS_PINS.md|pnpm-workspace.yaml|.*catalog.*)$/.test(e.name))
        manual.push(join(dir, e.name));
    }
    for (const e of entries) {
      const path = join(dir, e.name);
      if (e.isDirectory()) {
        if (
          /^(node_modules|dist|build|coverage|out|__fixtures__|fixtures?|\.git|\.cache|\.next|\.zfb.*|\.turbo)$/.test(
            e.name,
          )
        )
          continue;
        if (/^(templates?|examples?|vendor|generated|scaffolds?)$/.test(e.name))
          manual.push(path);
        else walk(path, lock);
      } else if (e.name === "package.json" && e.isFile()) {
        if (!lock) throw Error("No lock for " + path);
        const original = readFileSync(path);
        const data = JSON.parse(original.toString("utf8"));
        if (data.packageManager && !data.packageManager.startsWith("npm@"))
          throw Error("Expected npm " + path);
        manifests.push({ path, lock, data, original });
        for (const key of [
          "overrides",
          "resolutions",
          "catalog",
          "catalogs",
          "peerDependencies",
        ])
          if (data[key]) manual.push({ path, key, value: data[key] });
      }
    }
  }
  walk(root);
  return { locks, manifests, manual };
}

function parse(v) {
  if (typeof v !== "string") return;
  const m =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\w.-]+))?(?:\+([a-zA-Z0-9.-]+))?$/.exec(
      v,
    );
  if (
    !m ||
    [m[4], m[5]].some(
      (s) => s && s.split(".").some((x) => !x || x.includes("_")),
    ) ||
    m[4]?.split(".").some((x) => /^0\d+$/.test(x))
  )
    return;
  return {
    core: m.slice(1, 4).join("."),
    parts: [...m.slice(1, 4), ...(m[4]?.split(".") ?? [])],
    pre: m[4],
  };
}
function compare(a, b) {
  const x = parse(a).parts,
    y = parse(b).parts;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const l = x[i],
      r = y[i];
    if (l === r) continue;
    if (l === undefined || r === undefined)
      return (l === undefined ? 1 : -1) * (i === 3 ? 1 : -1);
    const n = /^\d+$/.test(l),
      m = /^\d+$/.test(r);
    if (n !== m) return n ? -1 : 1;
    return (n ? BigInt(l) > BigInt(r) : l > r) ? 1 : -1;
  }
  return 0;
}
export function choose(spec, doc) {
  const prefix = /^[~^]/.test(spec) ? spec[0] : "",
    current = spec.slice(prefix.length),
    v = parse(current);
  if (!v) return { reason: "preserve non-version" };
  const tags = doc["dist-tags"],
    latest = tags?.latest,
    versions = Object.keys(doc.versions);
  if (!parse(latest) || parse(latest).pre || !versions.includes(latest))
    throw Error("Invalid stable latest");
  let next = latest,
    reason = "stable latest";
  if (v.pre) {
    const channel = v.pre.split(".")[0];
    const line = versions
      .filter(
        (x) =>
          parse(x)?.core === v.core && parse(x).pre?.split(".")[0] === channel,
      )
      .sort(compare);
    if (!line.length) throw Error("Missing prerelease line");
    next = line.at(-1);
    reason =
      tags[channel] === next
        ? "same prerelease line"
        : "stale or divergent tag";
    if (versions.includes(v.core) || compare(latest, v.core) >= 0)
      return { reason: "graduation requires decision", candidate: next };
  }
  return compare(next, current) > 0
    ? { next: prefix + next, reason }
    : { reason: "current or newer: " + reason };
}

export function advisory({ status, stdout, error }) {
  if (error || ![0, 1].includes(status)) throw Error("npm audit unavailable");
  const report = JSON.parse(stdout);
  if (
    report.error ||
    !report.vulnerabilities ||
    !Number.isInteger(report.metadata?.vulnerabilities?.total)
  )
    throw Error("Invalid npm audit response");
  return report;
}
const audit = (cwd) =>
  advisory(
    spawnSync("npm", ["audit", "--json"], {
      cwd,
      encoding: "utf8",
      maxBuffer: 16e6,
    }),
  );
async function lookup(name) {
  if (!/^@takazudo\/[a-z0-9._-]+$/.test(name)) throw Error("Invalid name");
  const response = await fetch(
    "https://registry.npmjs.org/" + encodeURIComponent(name),
    { signal: AbortSignal.timeout(20000) },
  );
  if (!response.ok) throw Error(name + " " + response.status);
  return response.json();
}
export async function plan(root, args, { get = lookup, report = audit } = {}) {
  const { locks, manifests, manual } = inventory(root);
  const composite = args.includes("--composite"),
    dry = args.includes("--dry-run");
  const filters = args.filter(
    (x) =>
      !x.startsWith("--reviewed=") &&
      !["--json", "--apply", "--composite", "--dry-run", "all"].includes(x),
  );
  if (filters.some((x) => !x.startsWith("@takazudo/")))
    throw Error("Expected exact scoped names");
  const baseline = composite
    ? locks.map((lock) => ({ lock, report: report(lock) }))
    : [];
  const cache = new Map(),
    changes = [],
    dirty = new Set();
  const local = new Set(manifests.map((m) => m.data.name));
  for (const m of manifests) {
    for (const key of [
      "dependencies",
      "devDependencies",
      "optionalDependencies",
    ]) {
      for (const [name, spec] of Object.entries(m.data[key] ?? {})) {
        if (typeof spec !== "string") throw Error(m.path);
        if (!parse(spec.replace(/^[~^]/, ""))) {
          manual.push({ path: m.path, key, name, spec });
          continue;
        }
        if (
          !name.startsWith("@takazudo/") ||
          (filters.length && !filters.includes(name))
        )
          continue;
        if (local.has(name)) {
          manual.push({ path: m.path, name, spec, reason: "workspace pin" });
          continue;
        }
        if (!cache.has(name)) cache.set(name, await get(name));
        const result = choose(spec, cache.get(name));
        changes.push({
          path: m.path,
          lock: m.lock,
          key,
          name,
          spec,
          ...result,
        });
        if (result.next) {
          m.data[key][name] = result.next;
          dirty.add(m);
        }
      }
    }
  }
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        changes,
        manual,
        sources: manifests.map(({ path, original }) => [
          path,
          createHash("sha256").update(original).digest("hex"),
        ]),
      }),
    )
    .digest("hex");
  if (!dry && args.includes("--apply")) {
    if (!args.includes("--reviewed=" + digest))
      throw Error("Missing or stale reviewed plan digest");
    if (composite || changes.some((x) => x.candidate))
      throw Error("Manual reconciliation required");
    // Check the complete set before writing even the first root.
    const current = inventory(root).manifests;
    if (
      current.length !== manifests.length ||
      current.some(
        ({ path, original, lock }, i) =>
          path !== manifests[i].path ||
          lock !== manifests[i].lock ||
          !original.equals(manifests[i].original),
      )
    )
      throw Error("Manifest drift during resolution");
    for (const m of dirty)
      writeFileSync(m.path, JSON.stringify(m.data, null, 2) + "\n");
  }
  return { locks, baseline, changes, manual, digest };
}
if (import.meta.main) {
  const args = process.argv.slice(2);
  const result = await plan(".", args);
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else console.dir(result, { depth: null });
}
