import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { packageName, repository } from "./package.mjs";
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
  const latest = doc["dist-tags"]?.latest;
  assert.ok(
    typeof latest === "string" && Object.hasOwn(doc.versions, latest),
    "Unknown latest",
  );
  if (!Object.hasOwn(doc.versions, c.version)) {
    for (const version of Object.keys(doc.versions)) {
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
  assert.ok(entry._npmUser?.trustedPublisher, "Missing trusted publisher");
  return "present";
}

export function provenance(c, body) {
  const att = body.attestations.find((a) => a.predicateType === slsa);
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
  assert.ok(invocation.startsWith(url + "/actions/runs/"));
  assert.match(
    invocation.slice((url + "/actions/runs/").length),
    /^\d+\/attempts\/\d+$/,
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
