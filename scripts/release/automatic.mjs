import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { validateBinding, validateRun } from "./admit.mjs";
import { compare } from "./candidate.mjs";
import { currentMain } from "./github.mjs";
import { apps, packageName, repository } from "./package.mjs";

const workflow = "release-actions.yml";

export function checkPush(env, event) {
  assert.equal(env.GITHUB_EVENT_NAME, "push");
  assert.equal(env.GITHUB_REPOSITORY, repository);
  assert.equal(env.GITHUB_REF, "refs/heads/main");
  assert.equal(
    env.GITHUB_WORKFLOW_REF,
    repository + "/.github/workflows/" + workflow + "@refs/heads/main",
  );
  assert.match(env.GITHUB_SHA, /^[a-f0-9]{40}$/);
  assert.equal(env.GITHUB_WORKFLOW_SHA, env.GITHUB_SHA);
  assert.equal(env.GITHUB_RUN_ATTEMPT, "1");
  assert.match(env.GITHUB_RUN_ID, /^[1-9]\d*$/);
  assert.equal(event.repository.full_name, repository);
  assert.equal(event.ref, env.GITHUB_REF);
  assert.equal(event.after, env.GITHUB_SHA);
  assert.match(event.before, /^[a-f0-9]{40}$/);
  for (const flag of ["forced", "created", "deleted"])
    assert.equal(event[flag], false);
  // A normal merge by the repository owner is the release decision.
  assert.equal(event.repository.owner.login, "Takazudo");
  assert.ok(Number.isSafeInteger(event.repository.owner.id));
  assert.equal(event.sender.id, event.repository.owner.id);
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const receipt = "release-candidate.json";
const pkg = "packages/paper/package.json";
const lock = "package-lock.json";
const log = "CHANGELOG.md";

// Use committed bytes. A release PR must contain only prepare's output, with
// no extra files, mode changes, lock updates, or changes to old notes.
export function checkDelta(c, before, after, read = git) {
  assert.match(before, /^[a-f0-9]{40}$/);
  assert.match(after, /^[a-f0-9]{40}$/);
  const changes = read(
    "diff",
    "--no-renames",
    "--name-only",
    "-z",
    before,
    after,
    "--",
  )
    .split("\0")
    .slice(0, -1);
  if (!changes.includes(receipt)) return false;
  assert.equal(c.base, before);
  assert.deepEqual(
    changes.sort(),
    [
      receipt,
      pkg,
      lock,
      log,
      ...apps.map((app) => app + "/package.json"),
    ].sort(),
  );
  assert.equal(read("diff", "--summary", before, after, "--"), "");
  const old = (path) => read("show", before + ":" + path);
  const expect = (path, content) =>
    assert.equal(
      read("show", after + ":" + path),
      content,
      "Unexpected release delta in " + path,
    );
  const json = (path, value) =>
    expect(path, JSON.stringify(value, null, 2) + "\n");
  const manifest = JSON.parse(old(pkg));
  const previous = manifest.version;
  assert.ok(compare(c.version, previous) > 0);
  manifest.version = c.version;
  json(pkg, manifest);
  const data = JSON.parse(old(lock));
  data.packages["packages/paper"].version = c.version;
  for (const app of apps) {
    const path = app + "/package.json";
    const file = JSON.parse(old(path));
    file.dependencies[packageName] = c.version;
    data.packages[app].dependencies[packageName] = c.version;
    json(path, file);
  }
  json(lock, data);
  json(receipt, { version: c.version, base: before, integrity: c.integrity });
  assert.ok(old(log).startsWith("# Changelog\n"));
  expect(
    log,
    "# Changelog\n\n## " +
      c.version +
      "\n\n" +
      c.notes +
      "\n" +
      old(log).slice("# Changelog\n".length),
  );
  return true;
}

async function independentReview(pr, get) {
  const reviews = await get("pulls/" + pr.number + "/reviews?per_page=100");
  assert.ok(
    Array.isArray(reviews) && reviews.length < 100,
    "Incomplete review history",
  );
  // Fail closed on unresolved objections and on approvals withdrawn or
  // superseded after review. A comment from a shared login proves nothing.
  const decisions = new Map();
  for (const review of reviews) {
    if (review.state === "COMMENTED") continue;
    assert.ok(
      ["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(review.state),
    );
    decisions.set(review.user.id, review);
  }
  assert.ok(Number.isSafeInteger(pr.user.id));
  let approved = false;
  for (const review of decisions.values()) {
    assert.notEqual(
      review.state,
      "CHANGES_REQUESTED",
      "Outstanding changes requested",
    );
    const { user } = review;
    if (
      review.state !== "APPROVED" ||
      review.commit_id !== pr.head.sha ||
      !(Date.parse(review.submitted_at) < Date.parse(pr.merged_at)) ||
      user.type !== "User" ||
      user.id === pr.user.id ||
      user.id === pr.merged_by.id
    )
      continue;
    assert.ok(Number.isSafeInteger(user.id));
    assert.match(user.login, /^[a-zA-Z0-9-]+$/);
    const access = await get("collaborators/" + user.login + "/permission");
    assert.equal(access.user.id, user.id);
    if (["write", "maintain", "admin"].includes(access.permission)) {
      console.log(
        "Independent review",
        review.id,
        user.login,
        review.commit_id,
      );
      approved = true;
    }
  }
  assert.ok(
    approved,
    "Missing independent write-authorized approval on the exact head before merge",
  );
}

// Poll only absent index entries or pending checks. Never choose between
// duplicate runs, retry failed checks, or repeat a write.
async function indexed(read, wait) {
  for (let i = 0; i < 60; i++) {
    const result = await read();
    if (result !== null) return result;
    if (i < 59) await wait(5000);
  }
  throw Error("GitHub evidence did not converge");
}

async function uniqueRun(get, file, event, sha, wait) {
  const path =
    "actions/workflows/" + file + "/runs?event=" + event + "&head_sha=" + sha;
  return indexed(async () => {
    const page = await get(path);
    assert.equal(page.total_count, page.workflow_runs.length);
    if (!page.total_count) return null;
    assert.equal(page.total_count, 1, "Ambiguous workflow execution");
    const [run] = page.workflow_runs;
    assert.ok(Number.isSafeInteger(run.id) && run.id > 0);
    assert.equal(run.run_attempt, 1);
    assert.equal(run.path, ".github/workflows/" + file);
    assert.equal(run.head_sha, sha);
    assert.equal(run.event, event);
    if (
      file === "check.yml" &&
      ["queued", "in_progress", "waiting", "pending", "requested"].includes(
        run.status,
      )
    )
      return null;
    return run;
  }, wait);
}

export async function automatic(c, env, event, get, wait = delay) {
  checkPush(env, event);
  assert.equal(c.sha, event.after);
  assert.equal(c.base, event.before);
  await currentMain(c.sha, get);
  const number = await indexed(async () => {
    const prs = await get("commits/" + c.sha + "/pulls?per_page=100");
    assert.ok(Array.isArray(prs));
    if (!prs.length) return null;
    assert.equal(prs.length, 1);
    assert.equal(prs[0].merge_commit_sha, c.sha);
    assert.ok(Number.isSafeInteger(prs[0].number) && prs[0].number > 0);
    return prs[0].number;
  }, wait);
  const pr = await get("pulls/" + number);
  assert.equal(pr.number, number);
  assert.equal(pr.merged_by.id, event.sender.id);
  assert.equal(pr.base.sha, c.base);
  const head = pr.head.sha;
  assert.match(head, /^[a-f0-9]{40}$/);
  validateBinding(
    { ...c, head },
    pr,
    await get("git/commits/" + head),
    await get("git/commits/" + c.sha),
  );
  for (const [type, sha, branch, label] of [
    ["pull_request", head, pr.head.ref, number],
    ["push", c.sha, "main", "main"],
  ]) {
    const run = await uniqueRun(get, "check.yml", type, sha, wait);
    assert.equal(run.display_title, "Paper " + label + " " + sha);
    const jobs = await get(
      "actions/runs/" + run.id + "/attempts/1/jobs?per_page=100",
    );
    assert.equal(jobs.total_count, jobs.jobs.length);
    validateRun(run, jobs, type, sha, branch, 1);
    const check = jobs.jobs.find((job) => job.name === "check");
    assert.equal(check.run_id, run.id);
    assert.equal(check.run_attempt, 1);
    assert.equal(check.head_sha, sha);
    if (type === "pull_request")
      assert.ok(Date.parse(check.completed_at) <= Date.parse(pr.merged_at));
    console.log(type, run.id, 1, sha);
  }
  const self = await uniqueRun(get, workflow, "push", c.sha, wait);
  assert.equal(String(self.id), env.GITHUB_RUN_ID);
  assert.equal(self.head_branch, "main");
  assert.equal(self.status, "in_progress");
  await independentReview(pr, get);
  await currentMain(c.sha, get);
  console.log("Admitted PR", number, "head", head, "merge", c.sha, c.integrity);
}
