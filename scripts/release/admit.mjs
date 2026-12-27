import assert from "node:assert/strict";
import { repository } from "./package.mjs";

const workflow = ".github/workflows/check.yml";
export function validateRun(run, jobs, event, sha, branch, attempt) {
  assert.equal(run.repository.full_name, repository);
  assert.equal(run.head_repository.full_name, repository);
  assert.equal(run.path, workflow);
  assert.equal(run.event, event);
  assert.equal(run.head_branch, branch);
  assert.equal(run.head_sha, sha);
  assert.equal(run.run_attempt, attempt);
  assert.equal(run.status, "completed");
  assert.equal(run.conclusion, "success");
  const checks = jobs.jobs.filter((job) => job.name === "check");
  assert.equal(checks.length, 1);
  const [check] = checks;
  assert.equal(check.conclusion, "success");
  for (const name of [
    "Workspace checks",
    "Release tests",
    "Agent workflow contracts",
    ...(event === "pull_request" ? ["Guard release routing"] : []),
    "Verify candidate",
  ]) {
    const matches = check.steps.filter((s) => s.name === name);
    assert.equal(matches.length, 1);
    const [step] = matches;
    assert.equal(step?.conclusion, "success", name + " must execute");
  }
}

export function validateBinding(c, pr, head, merge) {
  assert.ok(pr.merged && !pr.draft);
  assert.equal(pr.base.repo.full_name, repository);
  assert.equal(pr.head.repo.full_name, repository);
  assert.equal(pr.base.ref, "main");
  assert.equal(pr.head.ref, "release/" + c.version);
  assert.equal(pr.head.sha, c.head);
  assert.equal(pr.merge_commit_sha, c.sha);
  assert.equal(head.sha, c.head);
  assert.equal(merge.sha, c.sha);
  assert.deepEqual(
    head.parents.map((p) => p.sha),
    [c.base],
  );
  assert.deepEqual(
    merge.parents.map((p) => p.sha),
    [c.base, c.head],
  );
  assert.equal(head.tree.sha, merge.tree.sha);
}

export async function admit(c, api, env) {
  assert.match(env.PR_NUMBER, /^[1-9]\d*$/);
  assert.match(c.head, /^[a-f0-9]{40}$/);
  assert.equal(c.sha, env.INTEGRATION_SHA);
  assert.equal(c.version, env.RELEASE_VERSION);
  const pr = await api("pulls/" + env.PR_NUMBER);
  validateBinding(
    c,
    pr,
    await api("git/commits/" + c.head),
    await api("git/commits/" + c.sha),
  );
  for (const [key, event, sha, branch] of [
    ["PR_RUN", "pull_request", c.head, pr.head.ref],
    ["MAIN_RUN", "push", c.sha, "main"],
  ]) {
    assert.match(env[key], /^[1-9]\d*\/[1-9]\d*$/);
    const [id, attempt] = env[key].split("/");
    const path = "actions/runs/" + id;
    const run = await api(path);
    assert.equal(String(run.id), id);
    validateRun(
      run,
      await api(path + "/attempts/" + attempt + "/jobs"),
      event,
      sha,
      branch,
      Number(attempt),
    );
    console.log(event, run.html_url, "attempt", attempt, sha);
  }
  console.log(
    "Reviewed tree",
    c.head,
    "integrated at",
    c.sha,
    "from",
    c.base,
    c.integrity,
  );
}
