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
import { witness } from "./guards.mjs";
import { automatic, checkDelta } from "./automatic.mjs";
import {
  digest,
  receipt,
  liveReceipt,
  matchAdmission,
} from "./qualification.mjs";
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
  const time = "2026-01-01T01:00:00Z",
    created = "2026-01-01T01:01:00Z";
  const body = receipt(
    c,
    4,
    head,
    head,
    { run: 10, attempt: 1, job: 110 },
    "d".repeat(64),
  );
  const comment = {
    fullDatabaseId: "8114787878",
    author: { login: owner.login, databaseId: owner.id },
    authorAssociation: "OWNER",
    url: "https://github.com/" + repository + "/pull/4#issuecomment-8114787878",
    body,
    createdAt: created,
    updatedAt: created,
    lastEditedAt: null,
    isMinimized: false,
  };
  const page = {
    totalCount: 1,
    pageInfo: { hasNextPage: false },
    nodes: [comment],
  };
  const latestReviews = {
    totalCount: 0,
    pageInfo: { hasNextPage: false },
    nodes: [],
  };
  const latestOpinionatedReviews = structuredClone(latestReviews);
  const list = async (n) => {
    assert.equal(n, 4);
    return { comments: page, latestReviews, latestOpinionatedReviews };
  };
  const direct = {
    id: Number(comment.fullDatabaseId),
    user: owner,
    created_at: created,
    updated_at: created,
    html_url: comment.url,
    body,
  };
  const pr = {
    number: 4,
    head: { ref: "release/" + c.version, sha: head, repo },
    base: { ref: "main", sha: base, repo },
    user: owner,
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
    ["issues/comments/" + comment.fullDatabaseId]: direct,
    ["git/commits/" + head]: {
      sha: head,
      parents: [{ sha: base }],
      tree: { sha: head },
    },
    ["git/commits/" + sha]: {
      sha,
      message:
        "Merge pull request #4 from Takazudo/release/1.2.3\n\nPaper-Qualification-v1 8114787878 " +
        digest(body),
      verification: { verified: true },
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
    const steps = [
      "Workspace checks",
      "Release tests",
      "Verify candidate",
      "Agent workflow contracts",
      "Guard release routing",
    ].map((name) => ({ name, conclusion: "success" }));
    if (type === "push") steps.at(-1).conclusion = "skipped";
    const job = {
      id: id + 100,
      status: "completed",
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
  ) => automatic(c, env, event, read, wait, list);
  return {
    qualify,
    latestReviews,
    latestOpinionatedReviews,
    env,
    event,
    get,
    info,
    paths,
    runs,
    jobs,
    pr,
    comment,
    page,
    list,
    direct,
    merge: info["git/commits/" + sha],
  };
}

test("owner-only merge with manager-qualified evidence advances on the first push only", async () => {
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

function reviews(connection, ...states) {
  connection.totalCount = states.length;
  connection.nodes = states.map((state) => ({ state }));
}

test("a later comment cannot clear a formal change request at admission", async () => {
  const f = fixture();
  reviews(f.latestReviews, "COMMENTED", "APPROVED");
  reviews(f.latestOpinionatedReviews, "APPROVED", "CHANGES_REQUESTED");
  await assert.rejects(f.qualify(), /Unresolved review/);
});

test("a request hidden by a comment blocks reservation recheck and the timed witness", async () => {
  const f = fixture();
  const admitted = await f.qualify();
  const retained = JSON.stringify(admitted);
  reviews(f.latestReviews, "COMMENTED");
  reviews(f.latestOpinionatedReviews, "CHANGES_REQUESTED");
  await assert.rejects(
    async () => matchAdmission(await f.qualify(), retained),
    /Unresolved review/,
  );
  await assert.rejects(
    witness(c, {}, f.get, Date.now, () => liveReceipt(admitted, f.get, f.list)),
    /Unresolved review/,
  );
});

test("zero reviews, dismissed requests and subsequent approvals permit manager qualification", async () => {
  const f = fixture();
  const retained = JSON.stringify(await f.qualify());
  for (const [latest, opinion] of [
    ["COMMENTED", []],
    ["DISMISSED", []],
    ["DISMISSED", ["DISMISSED"]],
    ["APPROVED", ["APPROVED"]],
    ["COMMENTED", ["APPROVED"]],
  ]) {
    reviews(f.latestReviews, latest);
    reviews(f.latestOpinionatedReviews, ...opinion);
    matchAdmission(await f.qualify(), retained);
  }
});

test("both review connections must be complete and have known states", async () => {
  for (const key of ["latestReviews", "latestOpinionatedReviews"]) {
    for (const change of [
      (page) => (page.pageInfo.hasNextPage = true),
      (page) => page.totalCount++,
      (page) => reviews(page, "PENDING"),
    ]) {
      const f = fixture();
      change(f[key]);
      await assert.rejects(f.qualify());
    }
  }
});

test("missing, edited, unverified, ambiguous, withdrawn or stale qualifications hold", async () => {
  for (const change of [
    (f) => {
      f.page.nodes = [];
      f.page.totalCount = 0;
    },
    (f) => (f.page.pageInfo.hasNextPage = true),
    (f) => {
      f.latestReviews.totalCount++;
      f.latestReviews.nodes.push({ state: "CHANGES_REQUESTED" });
    },
    (f) => f.page.totalCount++,
    (f) => {
      f.page.nodes.push({ ...f.comment });
      f.page.totalCount++;
    },
    (f) => {
      f.page.nodes.push({ body: "Paper-Withdrawal-v1 8114787878" });
      f.page.totalCount++;
    },
    (f) => (f.comment.body = "Paper-Withdrawal-v1 8114787878"),
    (f) => (f.comment.isMinimized = true),
    (f) => (f.comment.lastEditedAt = f.comment.createdAt),
    (f) => (f.comment.updatedAt = f.pr.merged_at),
    (f) => (f.comment.author.databaseId = 3),
    (f) => (f.comment.authorAssociation = "MEMBER"),
    (f) => (f.direct.body += " changed"),
    (f) => (f.direct.updated_at = f.pr.merged_at),
    (f) => (f.jobs[0].completed_at = f.pr.merged_at),
    (f) => (f.pr.merged_at = f.comment.createdAt),
    (f) => (f.merge.verification.verified = false),
    (f) => (f.merge.message = ""),
    (f) => (f.merge.message += "\n" + f.merge.message),
    (f) =>
      (f.merge.message = f.merge.message.replace("8114787878", "8114787879")),
    (f) => (f.merge.message = f.merge.message.slice(0, -4) + "ffff"),
    (f) =>
      (f.comment.body = f.comment.body.replace("d".repeat(64), "e".repeat(64))),
  ]) {
    const f = fixture();
    change(f);
    await assert.rejects(f.qualify(), String(change));
  }
});

test("even a bound manager comment must describe this exact candidate and executed CI", async () => {
  for (const change of [
    { repository: "other" },
    { pr: 9 },
    { version: "0.1.1" },
    { head: base },
    { base: head },
    { tree: sha },
    { integrity: "wrong" },
    { decision: "withdrawn" },
    { reviewSha256: "" },
    { ci: { run: 99, attempt: 1, job: 110 } },
    { ci: { run: 10, attempt: 2, job: 110 } },
    { ci: { run: 10, attempt: 1, job: 999 } },
  ]) {
    const f = fixture();
    const old = f.comment.body;
    const data = JSON.parse(old.slice(old.indexOf("{")));
    const body =
      "Paper-Qualification-v1 " + JSON.stringify({ ...data, ...change });
    f.merge.message = f.merge.message.replace(digest(old), digest(body));
    f.direct.body = f.comment.body = body;
    await assert.rejects(f.qualify());
  }
});

test("reservation requires the exact retained evidence even when another run would pass", async () => {
  const f = fixture();
  const first = await f.qualify();
  const retained = JSON.stringify(first);
  assert.deepEqual(first.prCI, { run: 10, attempt: 1, job: 110 });
  assert.deepEqual(first.mainCI, { run: 20, attempt: 1, job: 120 });
  assert.equal(first.qualification.digest, digest(f.comment.body));
  matchAdmission(await f.qualify(), retained);
  assert.throws(() => matchAdmission(first, undefined));
  for (const change of [
    (g) => g.jobs[1].id++,
    (g) => {
      g.runs[1].id = g.jobs[1].run_id = 21;
      g.info["actions/runs/21/attempts/1/jobs?per_page=100"] =
        g.info["actions/runs/20/attempts/1/jobs?per_page=100"];
    },
    (g) => {
      g.env.GITHUB_RUN_ID = "31";
      g.runs[2].id = 31;
    },
    (g) => {
      const old = g.comment.body;
      g.direct.body = g.comment.body = old.replace(
        "d".repeat(64),
        "e".repeat(64),
      );
      g.merge.message = g.merge.message.replace(
        digest(old),
        digest(g.comment.body),
      );
    },
  ]) {
    const g = fixture();
    change(g);
    const second = await g.qualify();
    assert.throws(() => matchAdmission(second, retained), /Admission changed/);
  }
  f.jobs[0].id++;
  await assert.rejects(f.qualify());
  f.page.nodes.push({ body: "Paper-Withdrawal-v1 8114787878" });
  f.page.totalCount++;
  await assert.rejects(liveReceipt(first, f.get, f.list), /withdrawn/);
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
    assert.match(block, /needs: (admit|release|\[admit, release\])\n/);
  }
  assert.match(source, /admission: .*steps.evidence.outputs.admission/);
  assert.equal(
    source.match(/ADMITTED: .*needs.admit.outputs.admission/g).length,
    2,
  );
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

for (const [index, event, step] of [
  [0, "PR", "Agent workflow contracts"],
  [0, "PR", "Guard release routing"],
  [1, "push", "Agent workflow contracts"],
]) {
  test(event + " admission rejects skipped " + step, async () => {
    const f = fixture();
    f.jobs[index].steps.find((s) => s.name === step).conclusion = "skipped";
    await assert.rejects(f.qualify(), /must execute/);
  });
}
