import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { admit } from "./admit.mjs";
import { candidate, prepare } from "./candidate.mjs";
import {
  api,
  currentMain,
  draft,
  finalize,
  reservation,
  readReservation,
  reserve,
  tagState,
} from "./github.mjs";
import {
  checkDispatch,
  guard,
  preflight,
  synchronize,
  witness,
} from "./guards.mjs";
import { audit, registryState, verify } from "./registry.mjs";

const env = process.env;
const [command, arg, extra] = process.argv.slice(2);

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
  if (command === "worker") {
    checkDispatch(env, "workers.yml");
    return currentMain(env.GITHUB_SHA);
  }
  if (command === "status") {
    assert.match(arg, /^[0-9a-f]{40}$/);
    const c = {
      ...candidate(),
      sha: arg,
      maintainer: env.PAPER_NPM_MAINTAINER,
    };
    c.claim = await readReservation(c);
    assert.ok(c.claim && (await tagState(c)));
    await verify(c);
    return audit(c);
  }

  const stage = env.STAGE;
  assert.ok(["admit", "tag", "publish", "verify", "recover"].includes(stage));
  assert.equal(env.GITHUB_RUN_ATTEMPT, "1");
  assert.equal(env.INTEGRATION_SHA, env.GITHUB_SHA);
  if (!["admit", "verify"].includes(stage)) {
    checkDispatch(env, "release-actions.yml");
    assert.equal(env.PAPER_REVIEWED_HEAD, env.CANDIDATE_SHA);
  }
  const c = {
    ...candidate(arg),
    sha: env.GITHUB_SHA,
    head: env.CANDIDATE_SHA,
    maintainer: env.PAPER_NPM_MAINTAINER,
  };
  assert.equal(c.version, env.RELEASE_VERSION);
  if (["admit", "audit", "finalize"].includes(command))
    c.claim = await readReservation(c);
  const expected = () =>
    reservation(c, env.RELEASE_ID, env.GITHUB_RUN_ID, env.GITHUB_RUN_ATTEMPT);
  switch (command) {
    case "admit": {
      assert.ok(arg);
      await admit(c, api, env);
      const tagged = await tagState(c);
      const state = await registryState(c);
      if (stage === "tag" || stage === "publish") {
        assert.equal(c.claim, null, "Reserved versions are verification-only");
        assert.equal(state, "absent");
      }
      if (stage === "publish") expected();
      if (stage === "verify" || stage === "recover") {
        assert.equal(state, "present");
        assert.equal(c.claim.releaseId, env.RELEASE_ID);
      }
      if (state === "present") assert.ok(tagged);
      console.log(c.tag, tagged ? "matched" : "absent", "npm", state);
      return;
    }
    case "draft":
      assert.equal(stage, "tag");
      assert.equal(await registryState(c), "absent");
      return draft(c);
    case "reserve":
      assert.equal(stage, "publish");
      assert.equal(await registryState(c), "absent");
      return reserve(c, expected());
    case "synchronize":
      assert.equal(stage, "publish");
      return synchronize(expected());
    case "witness":
      assert.equal(stage, "publish");
      return witness(c, expected());
    case "preflight":
    case "guard":
      assert.ok(arg);
      assert.equal(stage, "publish");
      assert.ok(!env.NODE_AUTH_TOKEN && !env.NPM_TOKEN);
      assert.ok(
        env.ACTIONS_ID_TOKEN_REQUEST_URL && env.ACTIONS_ID_TOKEN_REQUEST_TOKEN,
      );
      if (command === "preflight")
        return preflight(c, expected(), registryState);
      return guard(expected());
    case "audit":
    case "finalize": {
      assert.ok(["publish", "verify", "recover"].includes(stage));
      assert.equal(c.claim.releaseId, env.RELEASE_ID);
      if (stage === "publish") assert.deepEqual(c.claim, expected());
      assert.ok(await tagState(c));
      if (command === "audit") {
        await verify(c, stage === "publish" ? 48 : 1);
        audit(c);
        appendFileSync(
          env.GITHUB_OUTPUT,
          "verified=" + JSON.stringify(c.claim) + "\n",
        );
        return;
      }
      assert.notEqual(stage, "verify");
      assert.deepEqual(JSON.parse(env.AUDITED_CLAIM), c.claim);
      await verify(c);
      return finalize(c, c.claim);
    }
    default:
      throw Error("See RELEASE.md for release commands");
  }
}
await run();
