import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import test from "node:test";
import { automatic, checkDelta } from "./automatic.mjs";
import { apps, packageName, repository } from "./package.mjs";

const base = "a".repeat(40),
  head = "b".repeat(40),
  sha = "c".repeat(40);
const c = {
  base,
  sha,
  version: "1.2.3",
  notes: "Release notes",
  integrity: "sha512-" + Buffer.alloc(64).toString("base64"),
};

test("only the six preparation changes pass against frozen git trees", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "paper-tree-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" });
  git("init", "-q");
  const put = (file, content) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(
      join(cwd, file),
      typeof content === "string"
        ? content
        : JSON.stringify(content, null, 2) + "\n",
    );
  };
  const tree = () => {
    git("add", ".");
    return git("write-tree").trim();
  };
  const generate = (version, base, entry = "") => {
    const packages = { "packages/paper": { version } };
    put("packages/paper/package.json", { version });
    for (const app of apps) {
      packages[app] = { dependencies: { [packageName]: version } };
      put(app + "/package.json", packages[app]);
    }
    put("package-lock.json", { packages });
    put("release-candidate.json", { version, base, integrity: c.integrity });
    put(
      "CHANGELOG.md",
      "# Changelog\n" + entry + "\n## 1.2.2\n\nEarlier notes\n",
    );
  };
  generate("1.2.2", base);
  const before = tree(),
    candidate = { ...c, base: before };
  const check = () => checkDelta(candidate, before, tree(), git);
  put("source.js", "code only");
  assert.equal(check(), false);
  generate(c.version, before, "\n## 1.2.3\n\nRelease notes\n");
  assert.throws(check);
  rmSync(join(cwd, "source.js"));
  assert.ok(check());
  assert.throws(() => checkDelta(c, before, tree(), git));
  put("package-lock.json", { packages: {} });
  assert.throws(check);
  generate(c.version, before, "\n## 1.2.3\n\nOther notes\n");
  assert.throws(check);
  generate(c.version, before, "\n## 1.2.3\n\nRelease notes\n");
  put("packages/paper/package.json", {
    version: c.version,
    scripts: { install: "unexpected" },
  });
  assert.throws(check);
});

function fixture() {
  const owner = { id: 1, login: "Takazudo" },
    repo = { full_name: repository, owner };
  const env = {
    GITHUB_EVENT_NAME: "push",
    GITHUB_REPOSITORY: repository,
    GITHUB_RUN_ID: "30",
    GITHUB_RUN_ATTEMPT: "1",
    GITHUB_REF: "refs/heads/main",
    GITHUB_SHA: sha,
    GITHUB_WORKFLOW_SHA: sha,
    GITHUB_WORKFLOW_REF:
      repository + "/.github/workflows/release-actions.yml@refs/heads/main",
  };
  const event = {
    before: base,
    after: sha,
    sender: owner,
    repository: repo,
    ref: env.GITHUB_REF,
    forced: false,
    created: false,
    deleted: false,
  };
  const user = { login: "reviewer", id: 2, type: "User" };
  const time = "2026-01-01T01:00:00Z";
  const review = {
    id: 40,
    user,
    submitted_at: time,
    state: "APPROVED",
    commit_id: head,
  };
  const pr = {
    number: 4,
    head: { ref: "release/" + c.version, sha: head, repo },
    base: { ref: "main", sha: base, repo },
    user: { id: 3 },
    merged_by: owner,
    merged: true,
    merged_at: "2026-01-01T01:05:00Z",
    draft: false,
    merge_commit_sha: sha,
  };
  const info = {
    "branches/main": { name: "main", protected: true, commit: { sha } },
    ["commits/" + sha + "/pulls?per_page=100"]: [pr],
    "pulls/4": pr,
    "pulls/4/reviews?per_page=100": [review],
    "collaborators/reviewer/permission": {
      user: { ...user },
      permission: "write",
    },
    ["git/commits/" + head]: {
      sha: head,
      parents: [{ sha: base }],
      tree: { sha: head },
    },
    ["git/commits/" + sha]: {
      sha,
      parents: [{ sha: base }, { sha: head }],
      tree: { sha: head },
    },
  };
  const runs = [],
    jobs = [],
    paths = [];
  for (const [id, type, target, branch, label, file] of [
    [10, "pull_request", head, pr.head.ref, 4, "check.yml"],
    [20, "push", sha, "main", "main", "check.yml"],
    [30, "push", sha, "main", "main", "release-actions.yml"],
  ]) {
    const run = {
      id,
      event: type,
      head_branch: branch,
      head_sha: target,
      run_attempt: 1,
      path: ".github/workflows/" + file,
      repository: repo,
      head_repository: repo,
      display_title: "Paper " + label + " " + target,
      status: id === 30 ? "in_progress" : "completed",
      conclusion: id === 30 ? null : "success",
    };
    const path =
      "actions/workflows/" +
      file +
      "/runs?event=" +
      type +
      "&head_sha=" +
      target;
    paths.push(path);
    runs.push(run);
    info[path] = { total_count: 1, workflow_runs: [run] };
    if (id === 30) continue;
    const steps = ["Workspace checks", "Release tests", "Verify candidate"].map(
      (name) => ({ name, conclusion: "success" }),
    );
    const job = {
      run_id: id,
      run_attempt: 1,
      name: "check",
      conclusion: "success",
      head_sha: target,
      steps,
      completed_at: time,
    };
    jobs.push(job);
    info["actions/runs/" + id + "/attempts/1/jobs?per_page=100"] = {
      total_count: 1,
      jobs: [job],
    };
  }
  const get = async (path, method) => {
    assert.equal(method, undefined);
    assert.ok(info[path], path);
    return info[path];
  };
  const qualify = (
    read = get,
    wait = () => assert.fail("unexpected polling"),
  ) => automatic(c, env, event, read, wait);
  return { qualify, env, event, get, info, paths, runs, jobs, pr, review };
}

test("an exact independently approved merge advances on the first push only", async () => {
  await fixture().qualify();
  for (const change of [
    (f) => (f.env.GITHUB_EVENT_NAME = "workflow_dispatch"),
    (f) => (f.env.GITHUB_RUN_ATTEMPT = "2"),
    (f) => (f.env.GITHUB_WORKFLOW_SHA = head),
    (f) => (f.env.GITHUB_RUN_ID = "29"),
    (f) => (f.event.forced = true),
    (f) => (f.event.before = head),
    (f) => (f.event.ref = "refs/heads/other"),
    (f) => (f.pr.merged_by = { id: 3 }),
    (f) => (f.pr.head.ref = "release/1.2.4"),
    (f) => (f.pr.head.sha = base),
    (f) => (f.pr.draft = true),
    (f) => (f.info["git/commits/" + sha].tree.sha = sha),
    (f) => (f.info["git/commits/" + head].parents = []),
    (f) => (f.info["branches/main"].protected = false),
    (f) => (f.info["branches/main"].commit.sha = head),
  ]) {
    const f = fixture();
    change(f);
    await assert.rejects(f.qualify(), String(change));
  }
});

test("same login, missing, superseded, untrusted, late and stale reviews hold", async () => {
  for (const change of [
    (f) => (f.info["pulls/4/reviews?per_page=100"] = []),
    (f) => (f.pr.user.id = 2),
    (f) => (f.review.user.id = 1),
    (f) => (f.review.commit_id = base),
    (f) => (f.review.submitted_at = f.pr.merged_at),
    (f) => (f.review.state = "COMMENTED"),
    (f) => (f.review.user.type = "Bot"),
    (f) => (f.info["collaborators/reviewer/permission"].permission = "read"),
    (f) => (f.info["collaborators/reviewer/permission"].user.id = 5),
    ...["DISMISSED", "CHANGES_REQUESTED"].map(
      (state) => (f) =>
        f.info["pulls/4/reviews?per_page=100"].push({ ...f.review, state }),
    ),
  ]) {
    const f = fixture();
    change(f);
    await assert.rejects(f.qualify(), String(change));
  }
});

test("ambiguous attempts, wrong PR binding and skipped or failed gates hold", async () => {
  for (const i of [0, 1, 2]) {
    const f = fixture();
    f.info[f.paths[i]] = {
      total_count: 2,
      workflow_runs: [f.runs[i], f.runs[i]],
    };
    await assert.rejects(f.qualify(), /Ambiguous/);
    const replay = fixture();
    replay.runs[i].run_attempt++;
    await assert.rejects(replay.qualify());
  }
  for (const i of [0, 1]) {
    for (const change of [
      (f) => (f.runs[i].display_title = "Paper 5 " + head),
      (f) => (f.runs[i].conclusion = "failure"),
      (f) => (f.jobs[i].run_id = 99),
      (f) => f.jobs[i].steps.push(f.jobs[i].steps[0]),
      ...[0, 1, 2].map(
        (j) => (f) => (f.jobs[i].steps[j].conclusion = "skipped"),
      ),
    ]) {
      const f = fixture();
      change(f);
      await assert.rejects(f.qualify(), String(change));
    }
  }
});

test("bounded polling of missing indices and in-progress checks, then live main recheck", async () => {
  const f = fixture();
  let polls = 0,
    waits = 0;
  const wait = (ms) => {
    assert.equal(ms, 5000);
    waits++;
  };
  const read = async (path) => {
    if (path.startsWith("commits/") && polls++ === 0) return [];
    if (path === f.paths[1]) {
      if (polls++ === 2) return { total_count: 0, workflow_runs: [] };
      if (polls === 4)
        return {
          total_count: 1,
          workflow_runs: [
            { ...f.runs[1], status: "in_progress", conclusion: null },
          ],
        };
    }
    return f.get(path);
  };
  await f.qualify(read, wait);
  assert.equal(waits, 3);
  waits = 0;
  f.runs[1].status = "queued";
  await assert.rejects(f.qualify(f.get, wait), /did not converge/);
  assert.equal(waits, 59);
  const g = fixture();
  let checks = 0;
  await assert.rejects(
    g.qualify(async (path) => {
      if (path === "branches/main" && ++checks === 2)
        g.info[path].commit.sha = head;
      return g.get(path);
    }),
    /Live main changed/,
  );
});

test("workflow limits the automatic path to main receipt changes and keeps dispatch verification-only for npm", () => {
  const source = readFileSync(".github/workflows/release-actions.yml", "utf8");
  assert.match(
    source,
    /on:\n  push:\n    branches: \[main\]\n    paths: \[release-candidate.json\]\n  workflow_dispatch:/,
  );
  assert.match(source, /options: \[verify, recover, withdraw\]/);
  for (const job of ["release", "draft-witness", "publish"]) {
    const block = source
      .split("\n  " + job + ":\n")[1]
      .split(/\n  [a-z-]+:/)[0];
    assert.match(block, /if: github.event_name == 'push'/);
    assert.match(block, /needs: (admit|release)\n/);
  }
  assert.equal(source.match(/id-token: write/g).length, 1);
  assert.equal(source.match(/exec npm publish/g).length, 1);
  assert.match(
    source,
    /needs.publish.result == 'success' && needs.draft-witness.result == 'success'/,
  );
  assert.match(
    readFileSync(".github/workflows/check.yml", "utf8"),
    /run-name: Paper .*pull_request.number.*pull_request.head.sha/,
  );
});
