import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import {
  api,
  checkDraft,
  currentMain,
  readReservation,
  tagState,
} from "./github.mjs";
import { repository } from "./package.mjs";

export function checkDispatch(env, workflow) {
  assert.equal(env.GITHUB_REPOSITORY, repository);
  assert.equal(env.GITHUB_EVENT_NAME, "workflow_dispatch");
  assert.equal(
    env.GITHUB_WORKFLOW_REF,
    repository + "/.github/workflows/" + workflow + "@refs/heads/main",
  );
  assert.equal(env.GITHUB_REF, "refs/heads/main");
  assert.equal(
    env.GITHUB_RUN_ATTEMPT,
    "1",
    "Reruns cannot perform release or deployment operations",
  );
  assert.match(env.GITHUB_SHA, /^[a-f0-9]{40}$/);
  assert.equal(env.PAPER_QUALIFIED_SHA, env.GITHUB_SHA);
}

// Both jobs are in npm-production. A separate non-OIDC runner sees drafts.
// The publish runner checks only this run's first attempt and exact named step.
export function peerStep(claim, response, jobName, stepName) {
  assert.equal(response.total_count, response.jobs.length);
  const matches = response.jobs.filter((job) => job.name === jobName);
  assert.equal(matches.length, 1);
  const [job] = matches;
  assert.equal(String(job.run_id), claim.run);
  assert.equal(String(job.run_attempt), claim.attempt);
  assert.equal(job.head_sha, claim.sha);
  assert.ok(!job.conclusion || job.conclusion === "success", "Peer failed");
  const steps = (job.steps ?? []).filter((step) => step.name === stepName);
  assert.ok(steps.length <= 1);
  return steps[0];
}
async function waitFor(claim, job, step, status, get) {
  for (let i = 0; i < 90; i++) {
    const response = await get(
      "actions/runs/" + claim.run + "/attempts/1/jobs?per_page=100",
    );
    const found = peerStep(claim, response, job, step);
    if (found?.status === status) return found;
    assert.notEqual(found?.status, "completed");
    await delay(status === "completed" ? 500 : 2000);
  }
  throw Error("Peer confirmation timed out");
}

// Keep slow checks and initial synchronization outside the timed handoff.
export async function preflight(c, claim, registryState, get = api) {
  assert.deepEqual(await readReservation(c, get), claim);
  assert.ok(await tagState(c, get));
  assert.equal(await registryState(c), "absent");
  await currentMain(c.sha, get);
}

export async function synchronize(claim, get = api) {
  await waitFor(claim, "publish", "Await draft witness", "in_progress", get);
}

const validationLimitMs = 8000;
const handoffLimitMs = 3000;

// A dedicated Actions step. Its started_at bounds ALL validation time,
// including both scans and the final direct read of the reviewed ID.
export async function witness(
  c,
  claim,
  get = api,
  now = Date.now,
  verifyQualification,
) {
  const start = now();
  if (verifyQualification) await verifyQualification();
  await checkDraft(c, claim, get);
  const elapsed = now() - start;
  assert.ok(
    elapsed >= 0 && elapsed <= validationLimitMs,
    "Draft validation timed out",
  );
}

export async function guard(claim, get = api, now = Date.now) {
  const step = await waitFor(
    claim,
    "draft-witness",
    "Verify live draft",
    "completed",
    get,
  );
  assert.equal(step.conclusion, "success");
  const start = Date.parse(step.started_at);
  const finish = Date.parse(step.completed_at);
  const time = now();
  assert.ok(
    start <= finish &&
      finish <= time &&
      time - start <= validationLimitMs &&
      time - finish <= handoffLimitMs,
    "Missing or stale draft witness",
  );
  // No more I/O here. The caller immediately execs npm.
}
