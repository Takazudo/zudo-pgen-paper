import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  draft,
  findRelease,
  finalize,
  reservation,
  reserve,
  tagState,
  checkDraft,
  currentMain,
} from "./github.mjs";
import { checkDispatch, peerStep, witness, guard } from "./guards.mjs";
import { repository } from "./package.mjs";

const c = {
  tag: "v0.1.0",
  sha: "a".repeat(40),
  integrity: "sri",
  notes: "Notes",
};
const claim = reservation(c, "1", "42", "1");
const at = Date.parse("2026-12-01T02:00:01Z");
const jobs = () => ({
  total_count: 2,
  jobs: ["draft-witness", "publish"].map((name, i) => ({
    name,
    run_id: 42,
    run_attempt: 1,
    head_sha: c.sha,
    steps: [
      i
        ? { name: "Await draft witness", status: "in_progress" }
        : {
            name: "Verify live draft",
            status: "completed",
            completed_at: new Date(at).toISOString(),
            conclusion: "success",
          },
    ],
  })),
});
function fixture() {
  const state = {
    refs: [],
    releases: [],
    writes: [],
    main: { name: "main", protected: true, commit: { sha: c.sha } },
    jobs: jobs(),
  };
  state.request = async (path, method, data) => {
    if (method) state.writes.push([method, path]);
    if (path === "branches/main") return state.main;
    if (path === "actions/runs/42/attempts/1/jobs?per_page=100")
      return state.jobs;
    if (path === "git/refs") {
      assert.ok(!state.refs.some((r) => r.ref === data.ref));
      state.refs.push({
        ref: data.ref,
        object: { type: data.sha === c.sha ? "commit" : "tag", sha: data.sha },
      });
      return data;
    }
    if (path === "git/tags")
      return (state.object = {
        ...data,
        sha: "b".repeat(40),
        object: { type: "commit", sha: data.object },
      });
    if (path === "git/tags/" + "b".repeat(40)) return state.object;
    if (path.startsWith("git/matching-refs/"))
      return state.refs.filter((r) =>
        r.ref.startsWith(path.slice("git/matching-".length)),
      );
    if (path.startsWith("releases?")) {
      const offset = 100 * (Number(path.split("page=").at(-1)) - 1);
      return state.releases.slice(offset, offset + 100);
    }
    if (path === "releases")
      return state.releases.push({
        ...data,
        id: 1,
        prerelease: false,
        html_url: "mock",
      });
    if (path === "releases/1") return Object.assign(state.releases[0], data);
    assert.fail(path);
  };
  return state;
}

test("a duplicate on the first or a later page hides no pending claim", async () => {
  for (const count of [0, 99, 199]) {
    const f = fixture();
    await draft(c, f.request);
    const first = f.releases[0];
    f.releases.push(
      ...Array.from({ length: count }, (_, i) => ({
        id: i + 2,
        tag_name: "other",
      })),
      { ...first, id: 999, body: c.notes + "\n\n<!-- paper-publish:42/1 -->" },
    );
    await assert.rejects(findRelease(c, f.request), /Multiple releases/);
    await assert.rejects(reserve(c, claim, f.request), /Multiple releases/);
    assert.equal(f.writes.length, 2);
  }
});

test("lost response, deletion, recreation and mutable notes cannot replay an upload", async () => {
  const f = fixture();
  await draft(c, f.request);
  await draft(c, f.request);
  await assert.rejects(reserve(c, { ...claim, releaseId: "2" }, f.request));
  await reserve(c, claim, f.request);
  const old = f.releases[0];
  for (const replacement of [
    [],
    [{ ...old, id: 2 }],
    [{ ...old, body: c.notes }],
    [{ ...old, draft: false }],
  ]) {
    f.releases = replacement;
    await assert.rejects(reserve(c, claim, f.request));
    await assert.rejects(witness(c, claim, f.request));
    await assert.rejects(draft(c, f.request));
  }
  f.releases = [old];
  await assert.rejects(checkDraft(c, { ...claim, run: "99" }, f.request));
  await witness(c, claim, f.request);
  await guard(
    c,
    claim,
    async () => "absent",
    f.request,
    () => at,
  );
  await finalize(c, claim, f.request);
  await finalize(c, claim, f.request);
  assert.equal(f.writes.length, 6);
  assert.equal(old.draft, false);
  f.refs[0].object.sha = "d".repeat(40);
  await assert.rejects(tagState(c, f.request));
});

test("OIDC runner rejects absent, stale, failed, duplicate and wrong-attempt witnesses", async () => {
  const f = fixture();
  const upload = () =>
    guard(
      c,
      claim,
      async () => "absent",
      f.request,
      () => at,
    );
  await draft(c, f.request);
  await assert.rejects(upload());
  await reserve(c, claim, f.request);
  await assert.rejects(
    guard(
      c,
      claim,
      async () => "present",
      f.request,
      () => at,
    ),
  );
  await assert.rejects(
    guard(
      c,
      claim,
      async () => "absent",
      f.request,
      () => at + 31000,
    ),
    /stale/,
  );
  for (const patch of [
    { run_id: 99 },
    { run_attempt: 5 },
    { head_sha: "0".repeat(40) },
    { conclusion: "failure" },
    {
      steps: [
        {
          name: "Verify live draft",
          status: "completed",
          conclusion: "skipped",
        },
      ],
    },
  ]) {
    f.jobs = jobs();
    Object.assign(f.jobs.jobs[0], patch);
    await assert.rejects(upload());
  }
  f.jobs = jobs();
  f.jobs.jobs[0] = f.jobs.jobs[1];
  await assert.rejects(upload());
  assert.throws(() =>
    peerStep(claim, f.jobs, "publish", "Await draft witness"),
  );
});

test("main moving after approval blocks all remaining writes", async () => {
  for (const point of ["draft", "reserve", "guard", "finalize"]) {
    const f = fixture();
    if (point !== "draft") await draft(c, f.request);
    if (["guard", "finalize"].includes(point))
      await reserve(c, claim, f.request);
    const actions = {
      draft: () => draft(c, f.request),
      reserve: () => reserve(c, claim, f.request),
      guard: () =>
        guard(
          c,
          claim,
          async () => "absent",
          f.request,
          () => at,
        ),
      finalize: () => finalize(c, claim, f.request),
    };
    const count = f.writes.length;
    f.main.commit.sha = "e".repeat(40);
    await assert.rejects(actions[point](), /Live main changed/);
    assert.equal(f.writes.length, count);
  }
  const f = fixture();
  f.main.protected = false;
  await assert.rejects(currentMain(c.sha, f.request), /Protect main/);
});

test("release and Worker dispatches reject reruns and withdrawal cannot reach a write", () => {
  for (const workflow of ["release-actions.yml", "workers.yml"]) {
    const env = {
      GITHUB_REPOSITORY: repository,
      GITHUB_WORKFLOW_REF:
        repository + "/.github/workflows/" + workflow + "@refs/heads/main",
      GITHUB_REF: "refs/heads/main",
      GITHUB_EVENT_NAME: "workflow_dispatch",
      GITHUB_RUN_ATTEMPT: "1",
      GITHUB_SHA: c.sha,
      PAPER_QUALIFIED_SHA: c.sha,
    };
    checkDispatch(env, workflow);
    assert.throws(() =>
      checkDispatch({ ...env, GITHUB_RUN_ATTEMPT: "2" }, workflow),
    );
    assert.throws(() =>
      checkDispatch({ ...env, PAPER_QUALIFIED_SHA: "" }, workflow),
    );
    const source = readFileSync(".github/workflows/" + workflow, "utf8");
    assert.match(
      source,
      /cancel-in-progress: .*withdraw.*github.run_attempt == '1'/,
    );
    if (workflow === "workers.yml") {
      assert.match(source, /!inputs.withdraw && github.run_attempt == '1'/);
      assert.match(
        source,
        /release\.mjs" worker\n\s+unset GH_TOKEN\n\s+node_modules\/\.bin\/cf deploy --prebuilt/,
      );
    } else {
      assert.match(source, /inputs.stage != 'withdraw'/);
      const publish = source.split("\n  publish:")[1].split("\n  audit:")[0];
      assert.match(publish, /if: inputs.stage == 'publish'/);
      assert.doesNotMatch(publish, /contents: write/);
      assert.match(source, /finalize:\n\s+needs: audit/);
      assert.match(source, /needs.audit.result == 'success'/);
    }
  }
});
