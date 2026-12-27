import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { packageName, repository } from "./package.mjs";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readJSON } from "./package.mjs";
import { compare } from "./candidate.mjs";

const registry = "https://registry.npmjs.org/";
const encoded = packageName.replace("/", "%2f");
const slsa = "https://slsa.dev/provenance/v1";

async function read(path) {
  const response = await fetch(registry + path, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { "cache-control": "no-cache" },
  });
  assert.equal(
    response.status,
    200,
    "Unknown npm state, HTTP " + response.status,
  );
  return response.json();
}

export function checkVersion(c, doc) {
  assert.equal(doc.name, packageName);
  assert.ok(
    doc.versions &&
      typeof doc.versions === "object" &&
      !Array.isArray(doc.versions) &&
      Object.keys(doc.versions).length,
  );
  assert.match(c.maintainer, /^[a-z0-9][a-z0-9_.-]*$/);
  assert.ok(
    Array.isArray(doc.maintainers) &&
      doc.maintainers.some((user) => user.name === c.maintainer),
    "Expected approved npm maintainer",
  );
  const latest = doc["dist-tags"]?.latest;
  assert.ok(
    typeof latest === "string" && Object.hasOwn(doc.versions, latest),
    "Unknown latest",
  );
  if (!Object.hasOwn(doc.versions, c.version)) {
    for (const [version, entry] of Object.entries(doc.versions)) {
      assert.equal(entry.name, packageName);
      assert.equal(entry.version, version);
      if (version === "0.0.0-stage" && version === latest) {
        assert.equal(
          entry._npmUser?.name,
          c.maintainer,
          "Unexpected placeholder publisher",
        );
      }
      if (version !== "0.0.0-stage")
        assert.ok(compare(version, c.version) < 0, "Refuse downgrade");
    }
    return "absent";
  }
  const entry = doc.versions[c.version];
  assert.equal(entry.name, packageName);
  assert.equal(entry.version, c.version);
  assert.equal(entry.dist.integrity, c.integrity);
  assert.equal(
    latest,
    c.version,
    "Existing version is not latest, investigate without republishing",
  );
  assert.equal(
    entry._npmUser?.trustedPublisher?.id,
    "github",
    "Expected GitHub trusted publisher",
  );
  return "present";
}

export function provenance(c, body) {
  const attestations = body.attestations.filter(
    (a) => a.predicateType === slsa,
  );
  assert.equal(attestations.length, 1);
  const [att] = attestations;
  assert.ok(att, "Missing npm provenance");
  const statement = JSON.parse(
    Buffer.from(att.bundle.dsseEnvelope.payload, "base64").toString(),
  );
  assert.equal(statement.predicateType, slsa);
  assert.equal(statement.subject.length, 1);
  assert.equal(
    statement.subject[0].name,
    "pkg:npm/%40takazudo/zudo-pgen-paper@" + c.version,
  );
  assert.equal(
    statement.subject[0].digest.sha512,
    Buffer.from(c.integrity.slice(7), "base64").toString("hex"),
  );
  const { buildDefinition, runDetails } = statement.predicate;
  const wf = buildDefinition.externalParameters.workflow;
  const url = "https://github.com/" + repository;
  assert.equal(wf.repository, url);
  assert.equal(wf.path, ".github/workflows/release-actions.yml");
  assert.equal(wf.ref, "refs/heads/main");
  assert.equal(buildDefinition.resolvedDependencies[0].digest.gitCommit, c.sha);
  const invocation = runDetails.metadata.invocationId;
  assert.match(c.claim.run, /^[1-9]\d*$/);
  assert.equal(c.claim.attempt, "1");
  assert.equal(
    invocation,
    url + "/actions/runs/" + c.claim.run + "/attempts/" + c.claim.attempt,
  );
  return invocation;
}

export async function registryState(c, get = read) {
  const doc = await get(encoded);
  const state = checkVersion(c, doc);
  if (state === "present") {
    const proof = provenance(
      c,
      await get("-/npm/v1/attestations/" + encoded + "@" + c.version),
    );
    console.log(
      packageName,
      c.version,
      "latest",
      c.integrity,
      proof,
      doc.versions[c.version]._npmUser.trustedPublisher,
    );
  }
  return state;
}

export function verifyAudit(c, lock, report) {
  const installed = lock.packages["node_modules/" + packageName];
  assert.equal(installed.version, c.version);
  assert.equal(installed.integrity, c.integrity);
  assert.deepEqual(report.invalid, []);
  assert.deepEqual(report.missing, []);
  const matches = report.verified.filter(
    (v) =>
      v.name === packageName &&
      v.version === c.version &&
      v.registry === registry,
  );
  assert.equal(matches.length, 1, "Expected npm-verified package");
  return provenance(c, { attestations: matches[0].attestationBundles });
}

// Validate the exact SLSA statement returned by npm's signature verifier.
// Keep installation and signature verification out of all write-capable jobs.
export function audit(c) {
  const cwd = mkdtempSync(join(tmpdir(), "paper-audit-"));
  const npm = (args) =>
    execFileSync(
      "npm",
      [...args, "--registry=" + registry, "--cache=" + join(cwd, "cache")],
      {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"],
        maxBuffer: 32 * 1024 * 1024,
      },
    );
  try {
    writeFileSync(
      join(cwd, "package.json"),
      JSON.stringify({ name: "paper-audit", private: true }),
    );
    npm([
      "install",
      "--ignore-scripts",
      "--no-fund",
      "--no-audit",
      "--save-exact",
      packageName + "@" + c.version,
    ]);
    const report = JSON.parse(
      npm(["audit", "signatures", "--json", "--include-attestations"]),
    );
    console.log(
      "Verified registry signature and provenance",
      verifyAudit(c, readJSON(join(cwd, "package-lock.json")), report),
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

export async function verify(c, attempts = 1) {
  for (let i = 1; i <= attempts; i++) {
    try {
      assert.equal(await registryState(c), "present");
      return;
    } catch (error) {
      if (i === attempts) throw error;
      console.warn("Registry readback pending", i, error.message);
      await delay(10000);
    }
  }
}
