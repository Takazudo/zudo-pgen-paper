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
        "Cache-Control": "no-cache",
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

export async function currentMain(sha, get = api) {
  assert.match(sha, /^[a-f0-9]{40}$/);
  const branch = await get("branches/main");
  assert.equal(branch.name, "main");
  assert.equal(branch.protected, true, "Protect main before releasing");
  assert.equal(branch.commit.sha, sha, "Live main changed");
}

async function write(c, request, path, method, body) {
  await currentMain(c.sha, request);
  return request(path, method, body);
}

export async function findRelease(c, get = api) {
  // Only the contents:write jobs can see drafts. Never stop at the first match.
  let match = null;
  const seen = new Set();
  for (let page = 1; ; page++) {
    const releases = await get("releases?per_page=100&page=" + page);
    assert.ok(Array.isArray(releases) && releases.length <= 100);
    for (const r of releases) {
      assert.ok(
        Number.isSafeInteger(r.id) && r.id > 0 && !seen.has(r.id),
        "Ambiguous release listing",
      );
      seen.add(r.id);
      if (r.tag_name !== c.tag) continue;
      assert.equal(match, null, "Multiple releases for " + c.tag);
      assert.equal(r.name, c.tag);
      assert.equal(r.target_commitish, c.sha);
      assert.equal(r.prerelease, false);
      assert.equal(typeof r.draft, "boolean");
      match = r;
    }
    if (releases.length < 100) return match;
  }
}

export function reservation(c, releaseId, run, attempt) {
  assert.match(releaseId, /^[1-9]\d*$/);
  assert.match(run, /^[1-9]\d*$/);
  assert.equal(attempt, "1", "Upload attempts cannot be replayed");
  return {
    releaseId,
    run,
    attempt,
    sha: c.sha,
    integrity: c.integrity,
    tag: c.tag,
  };
}
const claimTag = (c) => "paper-upload/" + c.tag;
const claimedNotes = (c, claim) =>
  c.notes +
  "\n\n<!-- paper-publish:" +
  claim.releaseId +
  "/" +
  claim.run +
  "/" +
  claim.attempt +
  " -->";

// This protected, create-only annotated ref survives draft deletion and editing.
// Every job, including read-only recovery, can rederive the original invocation.
export async function readReservation(c, get = api) {
  const tag = claimTag(c);
  const refs = await get("git/matching-refs/tags/" + tag);
  assert.ok(Array.isArray(refs));
  const matches = refs.filter((r) => r.ref === "refs/tags/" + tag);
  if (!matches.length) return null;
  assert.equal(matches.length, 1);
  const object = matches[0].object;
  assert.equal(object.type, "tag");
  assert.match(object.sha, /^[a-f0-9]{40}$/);
  const data = await get("git/tags/" + object.sha);
  assert.equal(data.tag, tag);
  assert.equal(data.sha, object.sha);
  assert.equal(data.object.type, "commit");
  assert.equal(data.object.sha, c.sha);
  const value = JSON.parse(data.message);
  assert.deepEqual(
    value,
    reservation(c, value.releaseId, value.run, value.attempt),
  );
  return value;
}

export async function checkDraft(
  c,
  expected,
  get = api,
  allowPublished = false,
) {
  assert.ok(expected);
  assert.ok(await tagState(c, get));
  assert.deepEqual(await readReservation(c, get), expected);
  const listed = await findRelease(c, get);
  assert.ok(listed, "Missing release");
  assert.equal(String(listed.id), expected.releaseId);
  assert.equal(listed.body.replaceAll("\r\n", "\n"), claimedNotes(c, expected));
  if (!allowPublished) assert.equal(listed.draft, true);

  // Pagination is not a snapshot. A new duplicate can arrive on an earlier
  // page. Rescan before the final direct read of the reviewed release ID.
  if (!allowPublished) {
    const repeated = await findRelease(c, get);
    assert.equal(repeated?.id, listed.id, "Release changed during pagination");
    assert.equal(repeated.body, listed.body);
    assert.equal(repeated.updated_at, listed.updated_at);
    assert.equal(repeated.draft, true);
    await currentMain(c.sha, get);
  }
  const release = await get("releases/" + expected.releaseId);
  for (const field of [
    "id",
    "tag_name",
    "name",
    "target_commitish",
    "prerelease",
    "draft",
    "body",
    "updated_at",
  ]) {
    assert.equal(
      release[field],
      listed[field],
      "Release changed during pagination: " + field,
    );
  }
  return release;
}

export async function draft(c, request = api) {
  assert.equal(
    await readReservation(c, request),
    null,
    "Version already reserved",
  );
  let release = await findRelease(c, request);
  if (release)
    assert.ok(
      release.draft && release.body.replaceAll("\r\n", "\n") === c.notes,
    );
  if (!(await tagState(c, request))) {
    await write(c, request, "git/refs", "POST", {
      ref: "refs/tags/" + c.tag,
      sha: c.sha,
    });
    assert.ok(await tagState(c, request));
  }
  if (!release) {
    await write(c, request, "releases", "POST", {
      tag_name: c.tag,
      name: c.tag,
      target_commitish: c.sha,
      body: c.notes,
      draft: true,
    });
    release = await findRelease(c, request);
  }
  assert.equal(release.draft, true);
  assert.equal(release.body.replaceAll("\r\n", "\n"), c.notes);
  console.log(release.html_url, "Release ID", release.id);
}

export async function reserve(c, claim, request = api) {
  assert.ok(await tagState(c, request));
  assert.equal(
    await readReservation(c, request),
    null,
    "Already reserved. Use verify only.",
  );
  const release = await findRelease(c, request);
  assert.equal(release?.draft, true);
  assert.equal(String(release.id), claim.releaseId);
  assert.equal(release.body.replaceAll("\r\n", "\n"), c.notes);
  const tag = claimTag(c);
  const object = await write(c, request, "git/tags", "POST", {
    tag,
    message: JSON.stringify(claim),
    object: c.sha,
    type: "commit",
  });
  assert.match(object.sha, /^[a-f0-9]{40}$/);
  await write(c, request, "git/refs", "POST", {
    ref: "refs/tags/" + tag,
    sha: object.sha,
  });
  assert.deepEqual(await readReservation(c, request), claim);
  await write(c, request, "releases/" + release.id, "PATCH", {
    body: claimedNotes(c, claim),
  });
  await checkDraft(c, claim, request);
}

export async function finalize(c, claim, request = api) {
  const release = await checkDraft(c, claim, request, true);
  if (release.draft)
    await write(c, request, "releases/" + release.id, "PATCH", {
      draft: false,
      make_latest: "true",
    });
  const result = await checkDraft(c, claim, request, true);
  assert.equal(result.draft, false);
  console.log(result.html_url);
}
