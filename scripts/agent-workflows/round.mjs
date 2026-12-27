// Read-only reconciliation of ledger snapshots. Remote branch creation is the
// exclusive claim. This module cannot reserve, publish or authorize a release.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateRun } from "../release/admit.mjs";
import { repository } from "../release/package.mjs";

export function claimRound(active, proposal) {
  if (!active.has(repository)) {
    const { base, develop, destinations } = proposal;
    assert(
      base && develop && Array.isArray(destinations) && destinations.length,
    );
    active.set(
      repository,
      Object.freeze({
        ...proposal,
        destinations: Object.freeze([...destinations]),
      }),
    );
  }
  return active.get(repository);
}

export function nextDestination({
  round,
  target,
  base,
  head,
  run,
  jobs,
  ledger,
  integratedDevelop,
}) {
  if (target !== "main") return null;
  assert.equal(integratedDevelop, round.develop, "Wrong frozen develop");
  assert.equal(base, round.candidateBase, "Stale integration base");
  assert.match(round.branch, /^release\/\d+\.\d+\.\d+$/);
  assert.ok(base && head && Number.isSafeInteger(run.id));
  validateRun(run, jobs, "pull_request", head, round.branch, 1);
  const job = jobs.jobs.find((item) => item.name === "check");
  assert.equal(job.run_id, run.id);
  assert.equal(job.head_sha, head);
  assert.equal(job.run_attempt, 1);
  for (const destination of round.destinations) {
    const state = ledger[destination];
    if (state === "verified" || state === "skipped") continue;
    assert.equal(state, "ready", "Hold for reconciliation of " + destination);
    return destination;
  }
  return null;
}

if (import.meta.main) {
  const { existing, proposal, ...evidence } = JSON.parse(
    readFileSync(0, "utf8"),
  );
  const active = new Map();
  if (existing) claimRound(active, existing);
  const round = claimRound(active, proposal);
  console.log(
    JSON.stringify({ round, next: nextDestination({ ...evidence, round }) }),
  );
}
