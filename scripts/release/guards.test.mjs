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
import {
  checkDispatch,
  peerStep,
  preflight,
  synchronize,
  witness,
  guard,
} from "./guards.mjs";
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
            started_at: new Date(at - 1000).toISOString(),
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
      return structuredClone(state.releases.slice(offset, offset + 100));
    }
    if (path === "releases")
      return state.releases.push({
        ...data,
        id: 1,
        prerelease: false,
        html_url: "mock",
      });
    if (path === "releases/1") {
      const release = state.releases.find((r) => r.id === 1);
      assert.ok(release, "Release 404");
      if (method === "PATCH") Object.assign(release, data);
      return structuredClone(release);
    }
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
  await preflight(c, claim, async () => "absent", f.request);
  await synchronize(claim, f.request);
  await witness(c, claim, f.request);
  await guard(claim, f.request, () => at);
  await finalize(c, claim, f.request);
  await finalize(c, claim, f.request);
  assert.equal(f.writes.length, 6);
  assert.equal(old.draft, false);
  f.refs[0].object.sha = "d".repeat(40);
  await assert.rejects(tagState(c, f.request));
});

test("OIDC runner rejects absent, stale, failed, duplicate and wrong-attempt witnesses", async () => {
  const f = fixture();
  const upload = () => guard(claim, f.request, () => at);
  await draft(c, f.request);
  await assert.rejects(preflight(c, claim, async () => "absent", f.request));
  await reserve(c, claim, f.request);
  await assert.rejects(preflight(c, claim, async () => "present", f.request));
  await assert.rejects(
    guard(claim, f.request, () => at + 29999),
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
      guard: () => witness(c, claim, f.request),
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
      assert.match(
        publish,
        /release\.mjs preflight[^\n]+\n + - name: Await draft witness/,
      );
      assert.match(
        publish,
        /release\.mjs guard[^\n]+\n +unset GH_TOKEN\n +cd "\$RUNNER_TEMP\/upload"\n +exec npm publish/,
      );
      assert.match(source, /finalize:\n\s+needs: audit/);
      assert.match(source, /needs.audit.result == 'success'/);
    }
  }
});

test("the final direct read catches a draft removed or changed after the last list response", async () => {
  for (const mutation of ["delete", "edit", "replace", "publish", "retag"]) {
    const f = fixture();
    await draft(c, f.request);
    await reserve(c, claim, f.request);
    let reads = 0;
    const get = async (path) => {
      if (path === "releases/1") {
        reads++;
        const current = f.releases[0];
        if (mutation === "delete") f.releases = [];
        if (mutation === "edit") current.body += "changed";
        if (mutation === "replace") current.id++;
        if (mutation === "publish") current.draft = false;
        if (mutation === "retag") current.tag_name = "v0.2.0";
      }
      return f.request(path);
    };
    await assert.rejects(
      witness(c, claim, get),
      /Release 404|changed during pagination/,
    );
    assert.equal(reads, 1);
  }
});

test("a duplicate inserted on an already scanned page blocks the witness", async () => {
  const f = fixture();
  await draft(c, f.request);
  await reserve(c, claim, f.request);
  f.releases.push(
    ...Array.from({ length: 100 }, (_, i) => ({
      id: i + 2,
      tag_name: "other",
    })),
  );
  let pages = 0;
  const get = async (path) => {
    const result = await f.request(path);
    if (path.startsWith("releases?") && ++pages === 2)
      f.releases.unshift({ ...f.releases[0], id: 999 });
    return result;
  };
  await assert.rejects(witness(c, claim, get), /Multiple releases/);
  assert.equal(pages, 3);
});

test("slow pagination consumes the validation budget even if completion is fresh", async () => {
  const f = fixture();
  await draft(c, f.request);
  await reserve(c, claim, f.request);
  f.releases.push(
    ...Array.from({ length: 100 }, (_, i) => ({
      id: i + 2,
      tag_name: "other",
    })),
  );
  let time = at;
  const get = async (path) => {
    if (path === "releases?per_page=100&page=2") time += 4500;
    return f.request(path);
  };
  await assert.rejects(
    witness(c, claim, get, () => time),
    /timed out/,
  );
  const step = f.jobs.jobs[0].steps[0];
  for (const [start, end] of [
    [at - 9000, at],
    [at - 4000, at - 3100],
    [at, at + 1],
    [at, at - 1],
    [undefined, at],
    [at, undefined],
  ]) {
    step.started_at = start && new Date(start).toISOString();
    step.completed_at = end && new Date(end).toISOString();
    await assert.rejects(
      guard(claim, f.request, () => at),
      /stale/,
    );
  }
});

test("a previous successful witness cannot permit a late upload after draft mutation", async () => {
  for (const mutation of ["delete", "edit", "duplicate"]) {
    const f = fixture();
    await draft(c, f.request);
    await reserve(c, claim, f.request);
    await preflight(c, claim, async () => "absent", f.request);
    await synchronize(claim, f.request);
    await witness(c, claim, f.request);
    if (mutation === "delete") f.releases = [];
    if (mutation === "edit") f.releases[0].body += " edit";
    if (mutation === "duplicate") f.releases.push({ ...f.releases[0], id: 2 });
    await assert.rejects(
      guard(claim, f.request, () => at + 29999),
      /stale/,
    );
    await assert.rejects(witness(c, claim, f.request));
  }
});

test("only the Actions receipt follows the witness's exact-ID read", async () => {
  const f = fixture();
  await draft(c, f.request);
  await reserve(c, claim, f.request);
  const events = [];
  const get = (path) => {
    events.push(path);
    return f.request(path);
  };
  await preflight(
    c,
    claim,
    async () => {
      events.push("npm");
      return "absent";
    },
    get,
  );
  await synchronize(claim, get);
  await witness(c, claim, get);
  await guard(claim, get, () => at);
  assert.ok(
    events.indexOf("npm") < events.indexOf("releases?per_page=100&page=1"),
  );
  assert.deepEqual(events.slice(-3), [
    "branches/main",
    "releases/1",
    "actions/runs/42/attempts/1/jobs?per_page=100",
  ]);
});
