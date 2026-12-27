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
  readReservation,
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
import { checkVersion } from "./registry.mjs";
import { packageName, repository } from "./package.mjs";

const c = {
  tag: "v0.1.0",
  sha: "a".repeat(40),
  integrity: "sri",
  notes: "Notes",
};
const temporaryTag = "untagged-1d5e196653fc4a3a5e88";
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
function fixture(version = c) {
  const state = {
    refs: [],
    releases: [],
    writes: [],
    main: { name: "main", protected: true, commit: { sha: version.sha } },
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
        object: {
          type: data.sha === version.sha ? "commit" : "tag",
          sha: data.sha,
        },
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
    if (path === "releases") {
      state.releases.push({
        updated_at: "2026-12-01T00:00:00Z",
        ...data,
        id: 1,
        prerelease: false,
        html_url: "mock",
      });
      return structuredClone(state.releases.at(-1));
    }
    if (path === "releases/1") {
      const release = state.releases.find((r) => r.id === 1);
      assert.ok(release, "Release 404");
      if (method === "PATCH") {
        Object.assign(release, data);
        // Model the observed result of a partial draft edit.
        if (!data.tag_name) release.tag_name = temporaryTag;
        release.updated_at = "2026-12-01T00:00:01Z";
      }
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
      assert.match(source, /options: \[verify, recover, withdraw\]/);
      const publish = source.split("\n  publish:")[1].split("\n  audit:")[0];
      assert.match(publish, /if: github.event_name == 'push'/);
      assert.doesNotMatch(publish, /contents: write/);
      assert.match(
        publish,
        /release\.mjs preflight[^\n]+\n + - name: Await draft witness/,
      );
      assert.match(
        publish,
        /release\.mjs guard[^\n]+\n +unset GH_TOKEN\n +cd "\$RUNNER_TEMP\/upload"\n +exec npm publish/,
      );
      assert.match(source, /finalize:\n\s+needs: \[release, audit\]/);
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

test("qualification withdrawal or slow receipt reads block the timed witness", async () => {
  const f = fixture();
  await draft(c, f.request);
  await reserve(c, claim, f.request);
  let time = at;
  await assert.rejects(
    witness(
      c,
      claim,
      f.request,
      () => time,
      async () => {
        throw Error("withdrawn");
      },
    ),
    /withdrawn/,
  );
  await assert.rejects(
    witness(
      c,
      claim,
      f.request,
      () => time,
      async () => {
        time += 8001;
      },
    ),
    /timed out/,
  );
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

test("creation and both explicit PATCHes tolerate only delayed list visibility", async () => {
  const f = fixture();
  const patches = [];
  let stale;
  let lagged = 0;
  const request = async (path, method, data) => {
    if (path.startsWith("releases?") && stale) {
      const reply = stale;
      stale = undefined;
      lagged++;
      return reply;
    }
    if (method && path.startsWith("releases")) {
      stale = structuredClone(f.releases);
      if (method === "PATCH") patches.push(data);
    }
    return f.request(path, method, data);
  };
  await draft(c, request);
  await reserve(c, claim, request);
  await witness(c, claim, request);
  await finalize(c, claim, request);
  const marked = {
    tag_name: c.tag,
    target_commitish: c.sha,
    name: c.tag,
    prerelease: false,
    draft: true,
    body: c.notes + "\n\n<!-- paper-publish:1/42/1 -->",
  };
  assert.deepEqual(patches, [
    marked,
    { ...marked, draft: false, make_latest: "true" },
  ]);
  assert.equal(lagged, 3);
  assert.equal(f.writes.length, 6);
});

test("a missing list entry never retries creation, including a later tag dispatch", async () => {
  const f = fixture();
  let polls = 0;
  const request = async (path, method, data) => {
    if (path.startsWith("releases?") && f.releases.length) {
      polls++;
      return [];
    }
    return f.request(path, method, data);
  };
  await assert.rejects(draft(c, request), /did not converge/);
  assert.equal(polls, 5);
  await assert.rejects(draft(c, request), /without a visible draft/);
  await draft(c, f.request);
  assert.equal(f.writes.length, 2);
});

test("never accept an untagged draft or changed ID on write, list or direct read", async () => {
  for (const point of ["response", "list", "direct"]) {
    for (const patch of [
      { tag_name: temporaryTag },
      { id: 2 },
      { target_commitish: "d".repeat(40) },
      { draft: false },
      { body: "edited" },
    ]) {
      const f = fixture();
      await draft(c, f.request);
      let patched = false;
      let conflicts = 0;
      const request = async (path, method, data) => {
        const result = await f.request(path, method, data);
        if (method === "PATCH") patched = true;
        if (
          patched &&
          ((point === "response" && method === "PATCH") ||
            (point === "list" && path.startsWith("releases?")) ||
            (point === "direct" && path === "releases/1" && !method))
        ) {
          conflicts++;
          Object.assign(Array.isArray(result) ? result[0] : result, patch);
        }
        return result;
      };
      await assert.rejects(reserve(c, claim, request));
      assert.equal(conflicts, 1);
      assert.deepEqual(await readReservation(c, f.request), claim);
      await assert.rejects(reserve(c, claim, f.request), /Already reserved/);
      assert.equal(f.writes.length, 5);
    }
  }
});

test("a detached draft conflicts with its title even beside a correctly tagged release", async () => {
  const f = fixture();
  await draft(c, f.request);
  f.releases.push({ ...f.releases[0], id: 9, tag_name: temporaryTag });
  await assert.rejects(reserve(c, claim, f.request), /Release tag mismatch/);
  f.releases.shift();
  await assert.rejects(draft(c, f.request), /Release tag mismatch/);
  assert.equal(f.writes.length, 2);
});

test("an inconsistent direct read cannot consume an upload reservation", async () => {
  const f = fixture();
  await draft(c, f.request);
  const request = async (...args) => {
    const result = await f.request(...args);
    if (args[0] === "releases/1") result.tag_name = temporaryTag;
    return result;
  };
  await assert.rejects(reserve(c, claim, request), /changed during pagination/);
  assert.equal(f.writes.length, 2);
  assert.equal(await readReservation(c, f.request), null);
});

test("a fresh version can pass the tag and registry checks while the failed version stays reserved", async () => {
  const next = {
    ...c,
    tag: "v0.1.1",
    version: "0.1.1",
    sha: "f".repeat(40),
    maintainer: "approved",
  };
  const f = fixture(next);
  const abandoned = reservation(c, "499266901", "52071818705", "1");
  const original = {
    id: Number(abandoned.releaseId),
    name: c.tag,
    tag_name: temporaryTag,
    target_commitish: c.sha,
    draft: true,
    prerelease: false,
    updated_at: "2026-12-27T06:57:43Z",
    body: c.notes + "\n\n<!-- paper-publish:499266901/52071818705/1 -->",
  };
  const oldSHA = "d".repeat(40);
  const tag = "paper-upload/" + c.tag;
  const refs = [
    { ref: "refs/tags/" + c.tag, object: { type: "commit", sha: c.sha } },
    { ref: "refs/tags/" + tag, object: { type: "tag", sha: oldSHA } },
  ];
  f.releases.push(structuredClone(original));
  f.refs.push(...structuredClone(refs));
  const request = async (path, ...args) =>
    path === "git/tags/" + oldSHA
      ? {
          tag,
          sha: oldSHA,
          object: { type: "commit", sha: c.sha },
          message: JSON.stringify(abandoned),
        }
      : f.request(path, ...args);
  const registry = () =>
    checkVersion(next, {
      name: packageName,
      maintainers: [{ name: next.maintainer }],
      "dist-tags": { latest: "0.0.0-stage" },
      versions: {
        "0.0.0-stage": {
          name: packageName,
          version: "0.0.0-stage",
          _npmUser: { name: next.maintainer },
        },
      },
    });
  assert.equal(await readReservation(next, request), null);
  assert.equal(await tagState(next, request), false);
  assert.equal(registry(), "absent");
  await assert.rejects(draft(c, request), /already reserved/);
  await assert.rejects(reserve(c, abandoned, request), /Already reserved/);
  await assert.rejects(witness(c, abandoned, request), /Release tag mismatch/);
  assert.equal(f.writes.length, 0);
  const fresh = reservation(next, "1", "77", "1");
  await draft(next, request);
  await reserve(next, fresh, request);
  await preflight(next, fresh, registry, request);
  await witness(next, fresh, request);
  assert.deepEqual(f.releases[0], original);
  assert.deepEqual(f.refs.slice(0, 2), refs);
  assert.deepEqual(await readReservation(c, request), abandoned);
});

test("a body-only marker edit can detach the reviewed tag and cannot be repaired or replayed", async () => {
  const f = fixture();
  await draft(c, f.request);
  const partial = (path, method, data) =>
    f.request(path, method, method === "PATCH" ? { body: data.body } : data);
  await assert.rejects(reserve(c, claim, partial), /tag_name/);
  assert.equal(f.releases[0].tag_name, temporaryTag);
  assert.equal(f.releases[0].name, c.tag);
  assert.equal(
    f.releases[0].body,
    c.notes + "\n\n<!-- paper-publish:1/42/1 -->",
  );
  assert.ok(await tagState(c, f.request));
  assert.deepEqual(await readReservation(c, f.request), claim);
  await assert.rejects(witness(c, claim, f.request), /Release tag mismatch/);
  await assert.rejects(finalize(c, claim, f.request), /Release tag mismatch/);
  await assert.rejects(reserve(c, claim, f.request), /Already reserved/);
  assert.equal(f.writes.length, 5);
});

test("a failed create receipt or conflicting readback never causes another POST", async () => {
  for (const point of ["lost", "id", "duplicate", "target", "timestamp"]) {
    const f = fixture();
    const request = async (path, method, data) => {
      const result = await f.request(path, method, data);
      if (path === "releases") {
        if (point === "lost") throw Error("Lost response");
        if (point === "id") result.id = 2;
        if (point === "duplicate") f.releases.push({ ...result, id: 2 });
        if (point === "target") result.target_commitish = "e".repeat(40);
        if (point === "timestamp") delete result.updated_at;
      }
      return result;
    };
    await assert.rejects(draft(c, request));
    assert.equal(f.writes.length, 2);
    if (point === "duplicate")
      await assert.rejects(draft(c, f.request), /Multiple releases/);
    else await draft(c, f.request);
    assert.equal(f.writes.length, 2);
  }
});
