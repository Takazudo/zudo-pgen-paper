import test from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  readdirSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, names } from "./check.mjs";
import { inventory, plan, choose, advisory } from "./resolve-bumps.mjs";

import { repository } from "../release/package.mjs";
const read = (p) => readFileSync(p, "utf8");
function temp(t) {
  const root = mkdtempSync(join(tmpdir(), "paper-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}
function snapshot(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true }).map((e) => [
    e.parentPath,
    e.name,
    e.isFile() ? read(join(e.parentPath, e.name)) : null,
  ]);
}

test("regular checkout, wrappers, aliases, nested scopes and drift", (t) => {
  check();
  const root = temp(t);
  for (const path of [
    "AGENTS.md",
    "CLAUDE.md",
    ".agents",
    ".claude",
    ".grok",
    ".codex",
  ])
    cpSync(path, join(root, path), { recursive: true });
  assert.equal(names.length, 5);
  const files = snapshot(root);
  check(root, true);
  check(root, true);
  assert.deepEqual(snapshot(root), files);
  for (const [dir, name, body] of files) {
    if (name === "SKILL.md" && !dir.includes(".agents/")) {
      const args = 'patch --flag "two words"';
      assert(body.replace("$ARGUMENTS", args).includes(args));
      if (dir.endsWith("l-make-release"))
        assert(body.includes("/l-release/SKILL.md"));
    }
  }
  const nested = join(root, "child");
  mkdirSync(nested);
  writeFileSync(join(nested, "AGENTS.md"), "Local only");
  assert.throws(() => check(root));
  for (const bad of ["Local only", "@CLAUDE.md", "@AGENTS.md\nLocal only"]) {
    writeFileSync(join(nested, "CLAUDE.md"), bad);
    assert.throws(() => check(root));
  }
  writeFileSync(join(nested, "CLAUDE.md"), "@AGENTS.md\n");
  check(root);
  const wrapper = join(root, ".grok/skills/l-release/SKILL.md");
  writeFileSync(wrapper, "stale");
  assert.throws(() => check(root));
  unlinkSync(wrapper);
  assert.throws(() => check(root));
  check(root, true);
  unlinkSync(join(root, ".agents/skills/l-release/SKILL.md"));
  assert.throws(() => check(root, true));
});

const doc = {
  "dist-tags": { latest: "1.2.0", next: "2.0.0-next.9" },
  versions: { "1.2.0": {}, "2.0.0-next.9": {}, "2.0.0-next.10": {} },
};
test("SemVer, stale channels and manual decisions", () => {
  for (const p of ["", "^", "~"])
    assert.equal(choose(p + "1.0.0", doc).next, p + "1.2.0");
  assert.equal(choose("2.0.0", doc).next, undefined);
  const stale = choose("2.0.0-next.9", doc);
  assert.equal(stale.next, "2.0.0-next.10");
  assert.match(stale.reason, /stale/);
  assert.match(
    choose("2.0.0-next.9", {
      ...doc,
      versions: { ...doc.versions, "2.0.0": {} },
    }).reason,
    /decision/,
  );
  for (const spec of [
    "workspace:*",
    "file:../a",
    "npm:alias@1",
    "catalog:",
    "link:foo",
    "git:a",
    "https://a",
    "next",
    "1.x",
  ])
    assert.equal(choose(spec, doc).next, undefined);
  assert.throws(() =>
    choose("1.0.0", { ...doc, "dist-tags": { latest: "2.0.0-next.9" } }),
  );
});

function report(total) {
  return advisory({
    status: total ? 1 : 0,
    stdout: JSON.stringify({
      vulnerabilities: total ? { x: { fixAvailable: true } } : {},
      metadata: { vulnerabilities: { total } },
    }),
  });
}
test("composite npm reports, one lookup, no partial writes", async (t) => {
  const root = temp(t);
  const pkg = {
    dependencies: {
      "@takazudo/a": "^1.0.0",
      "@takazudo/b": "~1.0.0",
      "@takazudo/c": "catalog:",
    },
    peerDependencies: { "@takazudo/a": "*" },
  };
  for (const dir of [root, join(root, "docs")]) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify(pkg));
    writeFileSync(join(dir, "package-lock.json"), "{}");
  }
  for (const dir of ["fixtures", "templates", "other"]) {
    mkdirSync(join(root, dir));
    writeFileSync(join(root, dir, "package.json"), "bad");
  }
  mkdirSync(join(root, "other/.git"));
  symlinkSync(root, join(root, "loop"));
  const before = snapshot(root);
  let calls = 0,
    reports = 0;
  const result = await plan(
    root,
    ["--composite", "--apply", "--dry-run", "--json", "@takazudo/a"],
    {
      get: () => {
        calls++;
        return doc;
      },
      report: () => {
        reports++;
        return report(1);
      },
    },
  );
  assert.equal(calls, 1);
  assert.equal(reports, 2);
  assert.equal(result.changes.length, 2);
  assert(result.manual.some((m) => m.key === "peerDependencies"));
  assert(result.manual.some((m) => m.spec === "catalog:"));
  assert(
    result.baseline.every(
      (b) =>
        b.report.metadata.vulnerabilities.total >
        report(0).metadata.vulnerabilities.total,
    ),
  );
  assert.throws(() => advisory({ status: 1, stdout: '{"error":"auth"}' }));
  await assert.rejects(
    plan(root, ["--apply"], {
      get: (name) => {
        if (name.endsWith("/b")) throw Error("offline");
        return doc;
      },
    }),
  );
  assert.deepEqual(snapshot(root), before);
  await assert.rejects(
    plan(root, ["--apply", "@takazudo/a"], { get: () => doc }),
    /digest/,
  );
  await plan(root, ["--apply", "--reviewed=" + result.digest, "@takazudo/a"], {
    get: () => doc,
  });
  assert.equal(
    JSON.parse(read(join(root, "docs/package.json"))).dependencies[
      "@takazudo/a"
    ],
    "^1.2.0",
  );
});

test("npm roots and no new age bypasses", () => {
  assert.deepEqual(inventory(".").locks, [".", "scripts/release/workers"]);
  const eligible = (name, hours) =>
    name.startsWith("@takazudo/") || hours * 60 >= 1440;
  assert(eligible("@takazudo/new", 1));
  assert(!eligible("@other/new", 1));
  assert(!eligible("create-new", 1));
  assert(eligible("normal", 25));
});

test("actual CI routes and package boundary", () => {
  const workflow = (name) => read(".github/workflows/" + name + ".yml");
  const ci = workflow("check");
  assert.match(ci, /  pull_request:\n  push:\n    branches: \[main\]/);
  assert.match(ci, /jobs:\n  check:\n    runs-on:/);
  assert.match(ci, /test "\$GITHUB_BASE_REF" = main/);
  assert.match(ci, /git diff --exit-code .*release-candidate.json/);
  assert.match(
    ci,
    /if: startsWith\(github.head_ref, 'release\/'\) \|\| steps.merge.outputs.candidate == 'true'/,
  );
  assert.doesNotMatch(ci, /labels|skip ci|npm publish|deploy|paths:/i);
  assert.match(
    workflow("release-actions"),
    /branches: \[main\]\n    paths: \[release-candidate.json\]/,
  );
  assert.match(workflow("workers"), /on:\n  workflow_dispatch:/);
  assert.match(workflow("workers"), /github.ref == 'refs\/heads\/main'/);
  assert.deepEqual(JSON.parse(read("packages/paper/package.json")).files, [
    "dist",
  ]);
  for (const site of ["docs", "demo"]) {
    const dir = "apps/" + site + "/dist";
    if (!readdirSync("apps/" + site).includes("dist")) continue;
    for (const file of readdirSync(dir, { recursive: true }).filter((p) =>
      /\.(html|json|md)$/.test(p),
    ))
      assert.doesNotMatch(
        read(join(dir, file)),
        /\.agents\/skills|scripts\/agent-workflows|l-release-recover/,
      );
  }
});

test("manifest drift in another lock stops every write", async (t) => {
  const root = temp(t);
  const original = JSON.stringify({ dependencies: { "@takazudo/a": "1.0.0" } });
  for (const dir of [root, join(root, "z")]) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "package-lock.json"), "{}");
    writeFileSync(join(dir, "package.json"), original);
  }
  const { digest } = await plan(root, [], { get: () => doc });
  const changed = join(root, "z/package.json");
  const concurrent = JSON.stringify({
    ...JSON.parse(original),
    description: "concurrent",
  });
  const apply = ["--apply", "--reviewed=" + digest];
  await assert.rejects(
    plan(root, apply, {
      get: () => {
        writeFileSync(changed, concurrent);
        return doc;
      },
    }),
    /drift/,
  );
  assert.equal(read(join(root, "package.json")), original);
  assert.equal(read(changed), concurrent);
  await assert.rejects(plan(root, apply, { get: () => doc }), /digest/);
});

test("inventory names and legacy aliases through nested and linked skills", (t) => {
  const root = temp(t);
  for (const path of [
    "AGENTS.md",
    "CLAUDE.md",
    ".agents",
    ".claude",
    ".grok",
    ".codex",
  ])
    cpSync(path, join(root, path), { recursive: true });
  const alias = join(root, ".codex/skills/l-make-release/SKILL.md");
  const old = read(alias);
  writeFileSync(alias, old.replaceAll("l-release/", "l-release-audit/"));
  assert.throws(() => check(root));
  writeFileSync(alias, old);
  const hidden = join(root, ".codex/skills/hidden");
  mkdirSync(hidden);
  const file = join(hidden, "SKILL.md");
  for (const declaration of [
    "name: l-release",
    "'name': 'l-release' # duplicate",
    'name: "l-make-release"',
    "name: >-\n  l-release",
  ]) {
    writeFileSync(file, "---\n" + declaration + "\n---\n");
    assert.throws(() => check(root), /duplicate/);
  }
  writeFileSync(file, "---\nname: unrelated\n---\n");
  check(root);
  symlinkSync(join(root, ".agents/skills/l-release"), join(hidden, "nested"));
  assert.throws(() => check(root), /duplicate/);
});

test("frozen round, exact evidence, coalescing and recovery", async () => {
  const { claimRound, nextDestination } = await import("./round.mjs");
  const active = new Map();
  const [round, other] = await Promise.all(
    ["D", "later"].map(async (develop) =>
      claimRound(active, {
        base: "original",
        candidateBase: "M",
        branch: "release/1.2.0",
        develop,
        destinations: ["one", "two"],
      }),
    ),
  );
  assert.deepEqual(other, round);
  assert.equal(round.develop, "D");
  assert.throws(
    () =>
      nextDestination({ round, target: "main", integratedDevelop: "later" }),
    /frozen develop/,
  );
  const repo = { full_name: repository };
  const run = {
    repository: repo,
    head_repository: repo,
    path: ".github/workflows/check.yml",
    event: "pull_request",
    head_branch: "release/1.2.0",
    id: 101,
    head_sha: "A",
    run_attempt: 1,
    status: "completed",
    conclusion: "success",
  };
  const steps = [
    "Workspace checks",
    "Release tests",
    "Agent workflow contracts",
    "Guard release routing",
    "Verify candidate",
  ].map((name) => ({ name, conclusion: "success" }));
  const jobs = {
    jobs: [
      {
        name: "check",
        conclusion: "success",
        steps,
        head_sha: "A",
        run_id: 101,
        run_attempt: 1,
      },
    ],
  };

  const writes = [],
    ledger = { one: "ready", two: "unknown" };
  const deliver = (target, base, head) => {
    const destination = nextDestination({
      round,
      target,
      base,
      head,
      run,
      jobs,
      ledger,
      integratedDevelop: "D",
    });
    if (destination) {
      writes.push(destination);
      ledger[destination] = "verified";
    }
  };
  for (const ref of ["feature", "sync"]) deliver("develop", "M", ref);
  steps[4].conclusion = "skipped";
  assert.throws(() => deliver("main", "M", "A"));
  steps[4].conclusion = "success";
  assert.throws(() => deliver("main", "changed", "A"));
  assert.throws(() => deliver("main", "M", "bot"));
  assert.deepEqual(writes, []);
  run.head_sha = "bot";
  run.id = 102;
  assert.throws(() => deliver("main", "M", "bot"));
  jobs.jobs[0].head_sha = "bot";
  jobs.jobs[0].run_id = 102;
  deliver("main", "M", "bot");
  assert.throws(() => deliver("main", "M", "bot"), /Hold for reconciliation/);
  assert.deepEqual(writes, ["one"]);
  ledger.two = "ready";
  deliver("main", "M", "bot");
  deliver("main", "M", "bot");
  assert.deepEqual(writes, ["one", "two"]);
});
