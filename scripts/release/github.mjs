import assert from "node:assert/strict";
import { repository } from "./package.mjs";

export async function api(path, method = "GET", data) {
  const response = await fetch(
    "https://api.github.com/repos/" + repository + "/" + path,
    {
      method,
      headers: {
        Authorization: "Bearer " + process.env.GH_TOKEN,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    },
  );
  assert.ok(response.ok, method + " " + path + " HTTP " + response.status);
  return response.json();
}

export async function tagState(c, get = api) {
  const refs = await get("git/matching-refs/tags/" + c.tag);
  assert.ok(Array.isArray(refs));
  const ref = refs.find((r) => r.ref === "refs/tags/" + c.tag);
  if (!ref) return false;
  assert.equal(ref.object.type, "commit");
  assert.equal(ref.object.sha, c.sha, "Never move a tag");
  return true;
}

export async function findRelease(c, get = api) {
  // GET by tag excludes drafts. Search all pages with contents:write.
  for (let page = 1; ; page++) {
    const releases = await get("releases?per_page=100&page=" + page);
    assert.ok(Array.isArray(releases));
    const match = releases.find((r) => r.tag_name === c.tag);
    if (match) {
      assert.equal(match.name, c.tag);
      assert.equal(match.target_commitish, c.sha);
      assert.equal(match.prerelease, false);
      return match;
    }
    if (releases.length < 100) return null;
  }
}

export const claim = (c) =>
  c.notes +
  "\n\n<!-- paper-publish:" +
  process.env.GITHUB_RUN_ID +
  "/" +
  process.env.GITHUB_RUN_ATTEMPT +
  " -->";
export function checkNotes(c, release) {
  const body = release.body.replaceAll("\r\n", "\n");
  if (body === c.notes) return "unclaimed";
  assert.ok(body.startsWith(c.notes));
  assert.match(
    body.slice(c.notes.length),
    /^\n\n<!-- paper-publish:\d+\/\d+ -->$/,
  );
  return "claimed";
}

export async function draft(c, request = api) {
  if (!(await tagState(c, request))) {
    await request("git/refs", "POST", {
      ref: "refs/tags/" + c.tag,
      sha: c.sha,
    });
    assert.ok(await tagState(c, request));
  }
  let release = await findRelease(c, request);
  if (!release) {
    await request("releases", "POST", {
      tag_name: c.tag,
      name: c.tag,
      target_commitish: c.sha,
      body: c.notes,
      draft: true,
    });
    release = await findRelease(c, request);
  }
  assert.ok(release.draft);
  checkNotes(c, release);
  console.log(release.html_url);
}

// Reserve the only upload attempt before giving a job OIDC permissions.
// A lost response or cancellation leaves a durable marker for investigation.
export async function reserve(c, state, request = api) {
  assert.ok(await tagState(c, request));
  const release = await findRelease(c, request);
  const status = checkNotes(c, release);
  if (state === "present") return "verify";
  assert.equal(state, "absent");
  assert.ok(release.draft);
  assert.equal(
    status,
    "unclaimed",
    "Pending publication, verify npm and the prior run before recovery",
  );
  const updated = await request("releases/" + release.id, "PATCH", {
    body: claim(c),
  });
  assert.equal(updated.body.replaceAll("\r\n", "\n"), claim(c));
  return "publish";
}

export async function finalize(c, request = api) {
  assert.ok(await tagState(c, request));
  const release = await findRelease(c, request);
  checkNotes(c, release);
  if (release.draft)
    await request("releases/" + release.id, "PATCH", {
      body: c.notes,
      draft: false,
      make_latest: "true",
    });
  const result = await findRelease(c, request);
  assert.equal(result.draft, false);
  assert.equal(checkNotes(c, result), "unclaimed");
  console.log(result.html_url);
}
