import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { admit } from "./admit.mjs";
import { candidate, prepare } from "./candidate.mjs";
import { api, draft, finalize, reserve, tagState } from "./github.mjs";
import { repository } from "./package.mjs";
import { registryState, verify } from "./registry.mjs";

const env = process.env;
const [command, arg, extra] = process.argv.slice(2);
const output = (key, value) =>
  appendFileSync(env.GITHUB_OUTPUT, key + "=" + value + "\n");

function actions(write) {
  assert.equal(env.GITHUB_REPOSITORY, repository);
  assert.equal(env.GITHUB_EVENT_NAME, "workflow_dispatch");
  assert.equal(
    env.GITHUB_WORKFLOW_REF,
    repository + "/.github/workflows/release-actions.yml@refs/heads/main",
  );
  assert.equal(env.GITHUB_REF, "refs/heads/main");
  assert.match(env.GITHUB_SHA, /^[0-9a-f]{40}$/);
  assert.equal(env.INTEGRATION_SHA, env.GITHUB_SHA);
  if (write) {
    assert.equal(env.PAPER_QUALIFIED_SHA, env.GITHUB_SHA);
    assert.equal(env.PAPER_REVIEWED_HEAD, env.CANDIDATE_SHA);
    assert.equal(
      env.GITHUB_RUN_ATTEMPT,
      "1",
      "Dispatch again for fresh admission",
    );
  }
}

async function run() {
  if (command === "prepare") return prepare(arg, extra);
  if (command === "check") {
    assert.ok(arg);
    const c = candidate(arg);
    if (env.GITHUB_EVENT_NAME === "pull_request")
      assert.equal(env.GITHUB_HEAD_REF, "release/" + c.version);
    console.log(c);
    return;
  }
  if (command === "status") {
    assert.match(arg, /^[0-9a-f]{40}$/);
    return verify({ ...candidate(), sha: arg });
  }
  actions(command !== "admit");
  const c = { ...candidate(arg), sha: env.GITHUB_SHA, head: env.CANDIDATE_SHA };
  assert.equal(c.version, env.RELEASE_VERSION);
  switch (command) {
    case "admit": {
      assert.ok(arg);
      await admit(c, api, env);
      const tagged = await tagState(c);
      const state = await registryState(c);
      if (state === "present") assert.ok(tagged);
      console.log(c.tag, tagged ? "matched" : "absent", "npm", state);
      return;
    }
    case "draft":
      assert.equal(env.STAGE, "tag");
      assert.equal(await registryState(c), "absent");
      return draft(c);
    case "reserve":
      assert.equal(env.STAGE, "publish");
      output("action", await reserve(c, await registryState(c)));
      return;
    case "guard":
      assert.ok(arg);
      assert.equal(env.STAGE, "publish");
      assert.ok(await tagState(c));
      assert.ok(!env.NODE_AUTH_TOKEN && !env.NPM_TOKEN);
      assert.ok(
        env.ACTIONS_ID_TOKEN_REQUEST_URL && env.ACTIONS_ID_TOKEN_REQUEST_TOKEN,
      );
      output("upload", (await registryState(c)) === "absent");
      return;
    case "finalize":
      assert.equal(env.STAGE, "publish");
      await verify(c, 48);
      return finalize(c);
    default:
      throw new Error("See RELEASE.md for release commands");
  }
}

await run();
