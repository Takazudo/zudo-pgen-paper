import test from "node:test";
import assert from "node:assert/strict";
import {
  checkManifest,
  checkWorkspace,
  packageName,
  repository,
} from "./package.mjs";
import { next } from "./candidate.mjs";
import { validateBinding, validateRun } from "./admit.mjs";
import { reservation } from "./github.mjs";
import {
  checkVersion,
  registryState,
  provenance,
  verifyAudit,
} from "./registry.mjs";

const c = {
  maintainer: "approved",
  version: "0.1.0",
  base: "b".repeat(40),
  head: "c".repeat(40),
  sha: "d".repeat(40),
  tag: "v0.1.0",
  notes: "Notes",
  integrity: "sha512-" + Buffer.alloc(64).toString("base64"),
};

test("stable release policy and initial version", () => {
  assert.equal(next("0.1.0", "0.1.0", true), "0.1.0");
  assert.equal(next("0.1.0", "minor"), "0.2.0");
  assert.equal(next("0.1.0", "patch"), "0.1.1");
  assert.equal(next("0.1.0", "major"), "1.0.0");
  for (const invalid of ["0.1.0", "0.0.9", "01.1.1", "latest", "0.2.0-rc.1"])
    assert.throws(() => next("0.1.0", invalid));
});

test("reject leaked files, install hooks, and dangling exports", () => {
  const pkg = checkWorkspace();
  const paths = Object.values(pkg.exports).flatMap((v) => [
    v.types.slice(2),
    v.default.slice(2),
  ]);
  checkManifest(pkg, paths);
  for (const path of [
    ".npmrc",
    "dist/input.zip",
    "dist/../x.js",
    "README.md.bak",
  ])
    assert.throws(() => checkManifest(pkg, [...paths, path]));
  assert.throws(() =>
    checkManifest({ ...pkg, scripts: { postinstall: "unexpected" } }, paths),
  );
  assert.throws(() =>
    checkManifest(
      pkg,
      paths.filter((p) => p !== "dist/index.js"),
    ),
  );
});

test("only a single reviewed commit integrated verbatim", () => {
  const repo = { full_name: repository };
  const pr = {
    merged: true,
    head: { repo, ref: "release/0.1.0", sha: c.head },
    base: { repo, ref: "main" },
    merge_commit_sha: c.sha,
  };
  const tree = { sha: "a".repeat(40) };
  const head = { sha: c.head, tree, parents: [{ sha: c.base }] };
  const merge = {
    sha: c.sha,
    tree,
    parents: [{ sha: c.base }, { sha: c.head }],
  };
  validateBinding(c, pr, head, merge);
  for (const change of [
    { tree: { sha: "bad" } },
    { parents: [{ sha: c.head }] },
    { sha: c.head },
  ])
    assert.throws(() => validateBinding(c, pr, head, { ...merge, ...change }));
  assert.throws(() =>
    validateBinding(c, { ...pr, merged: false }, head, merge),
  );
});

test("skipped checks, stale attempts and wrong event fail", () => {
  const repo = { full_name: repository };
  const run = {
    head_repository: repo,
    repository: repo,
    path: ".github/workflows/check.yml",
    event: "push",
    head_branch: "main",
    head_sha: c.sha,
    run_attempt: 2,
    status: "completed",
    conclusion: "success",
  };
  const steps = [
    "Workspace checks",
    "Release tests",
    "Agent workflow contracts",
    "Verify candidate",
  ].map((name) => ({ name, conclusion: "success" }));
  const verify = (changes = {}) =>
    validateRun(
      { ...run, ...changes },
      { jobs: [{ name: "check", conclusion: "success", steps }] },
      "push",
      c.sha,
      "main",
      2,
    );
  verify();
  for (const change of [
    { head_sha: c.head },
    { run_attempt: 1 },
    { event: "pull_request" },
    { path: "other" },
    { conclusion: "failure" },
  ])
    assert.throws(() => verify(change));
  steps.at(-1).conclusion = "skipped";
  assert.throws(() => verify());
});

const entry = {
  version: c.version,
  name: packageName,
  dist: { integrity: c.integrity },
  _npmUser: { trustedPublisher: { id: "github" } },
};
c.claim = reservation(c, "1", "42", "1");
const doc = {
  maintainers: [{ name: c.maintainer }],
  name: packageName,
  versions: { [c.version]: entry },
  "dist-tags": { latest: c.version },
};
const slsa = "https://slsa.dev/provenance/v1";
const url = "https://github.com/" + repository;
const proof = {
  predicateType: slsa,
  subject: [
    {
      name: "pkg:npm/%40takazudo/zudo-pgen-paper@0.1.0",
      digest: { sha512: "0".repeat(128) },
    },
  ],
  predicate: {
    buildDefinition: {
      externalParameters: {
        workflow: {
          repository: url,
          path: ".github/workflows/release-actions.yml",
          ref: "refs/heads/main",
        },
      },
      resolvedDependencies: [{ digest: { gitCommit: c.sha } }],
    },
    runDetails: {
      metadata: { invocationId: url + "/actions/runs/42/attempts/1" },
    },
  },
};
const attest = (statement) => ({
  attestations: [
    {
      predicateType: slsa,
      bundle: {
        dsseEnvelope: {
          payload: Buffer.from(JSON.stringify(statement)).toString("base64"),
        },
      },
    },
  ],
});

test("only known older package permits upload", async () => {
  assert.equal(
    checkVersion(c, {
      ...doc,
      versions: {
        "0.0.0-stage": {
          name: packageName,
          version: "0.0.0-stage",
          _npmUser: { name: c.maintainer },
        },
      },
      "dist-tags": { latest: "0.0.0-stage" },
    }),
    "absent",
  );
  for (const bad of [
    {},
    { ...doc, versions: {} },
    { ...doc, "dist-tags": { latest: "0.0.9" } },
    { ...doc, versions: { "0.2.0": {} }, "dist-tags": { latest: "0.2.0" } },
  ])
    assert.throws(() => checkVersion(c, bad));
  await assert.rejects(
    registryState(c, () => {
      throw Error("404");
    }),
  );
  assert.throws(() => checkVersion({ ...c, integrity: "other" }, doc));
  assert.throws(() =>
    checkVersion(c, {
      ...doc,
      versions: { [c.version]: { ...entry, _npmUser: {} } },
    }),
  );
});

test("existing version requires matching provenance subject and source", async () => {
  assert.equal(
    await registryState(c, (path) =>
      path.startsWith("-/") ? attest(proof) : doc,
    ),
    "present",
  );
  assert.throws(() => provenance({ ...c, sha: c.head }, attest(proof)));
  assert.throws(() => provenance(c, attest({ ...proof, subject: [] })));
  const other = structuredClone(proof);
  other.predicate.buildDefinition.externalParameters.workflow.path = "other";
  assert.throws(() => provenance(c, attest(other)));
  await assert.rejects(registryState(c, () => doc));
});

test("unknown or wrong npm owner and wrong publisher cannot authorize publication", () => {
  const stage = "0.0.0-stage";
  const placeholder = {
    ...doc,
    versions: {
      [stage]: {
        name: packageName,
        version: stage,
        _npmUser: { name: "other" },
      },
    },
    "dist-tags": { latest: stage },
  };
  assert.throws(() => checkVersion(c, placeholder), /placeholder publisher/);
  for (const maintainers of [undefined, [], [{ name: "other" }]]) {
    assert.throws(
      () => checkVersion(c, { ...doc, maintainers }),
      /approved npm maintainer/,
    );
    assert.throws(
      () => checkVersion(c, { ...placeholder, maintainers }),
      /approved npm maintainer/,
    );
  }
  for (const trustedPublisher of [{ id: "gitlab" }, "github", {}]) {
    assert.throws(
      () =>
        checkVersion(c, {
          ...doc,
          versions: {
            [c.version]: { ...entry, _npmUser: { trustedPublisher } },
          },
        }),
      /GitHub trusted publisher/,
    );
  }
});
test("registry and independently verified bundle must match the original run even on recovery", () => {
  const lock = {
    packages: {
      ["node_modules/" + packageName]: {
        version: c.version,
        integrity: c.integrity,
      },
    },
  };
  const report = {
    missing: [],
    invalid: [],
    verified: [
      {
        name: packageName,
        version: c.version,
        registry: "https://registry.npmjs.org/",
        attestationBundles: attest(proof).attestations,
      },
    ],
  };
  assert.equal(
    verifyAudit(c, lock, report),
    proof.predicate.runDetails.metadata.invocationId,
  );
  for (const change of [{ verified: [] }, { missing: [{}] }, { invalid: [{}] }])
    assert.throws(() => verifyAudit(c, lock, { ...report, ...change }));
  for (const suffix of ["42/attempts/5", "564/attempts/1"]) {
    const other = structuredClone(proof);
    other.predicate.runDetails.metadata.invocationId =
      url + "/actions/runs/" + suffix;
    assert.throws(() => provenance(c, attest(other)));
    const changed = structuredClone(report);
    changed.verified[0].attestationBundles = attest(other).attestations;
    assert.throws(() => verifyAudit(c, lock, changed));
  }
  assert.throws(() => provenance({ ...c, claim: null }, attest(proof)));
});
