import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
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
  const matches = refs.filter((r) => r.ref === "refs/tags/" + c.tag);
  assert.ok(matches.length <= 1, "Ambiguous release tag");
  const [ref] = matches;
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

export async function findRelease(c, get = api, expectedId) {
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
      // An untagged draft with the expected title or ID is a conflict, never
      // evidence of either a valid release or an available name.
      if (r.name === c.tag || r.id === expectedId)
        assert.equal(r.tag_name, c.tag, "Release tag mismatch");
      if (r.tag_name !== c.tag) continue;
      assert.equal(match, null, "Multiple releases for " + c.tag);
      assert.equal(r.name, c.tag);
      assert.equal(r.target_commitish, c.sha);
      assert.equal(r.prerelease, false);
      assert.equal(typeof r.draft, "boolean");
      assert.ok(
        typeof r.updated_at === "string" &&
          Number.isFinite(Date.parse(r.updated_at)),
        "Missing release timestamp",
      );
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

const releaseFields = [
  "id",
  "tag_name",
  "name",
  "target_commitish",
  "prerelease",
  "draft",
  "body",
  "updated_at",
];

function sameRelease(actual, expected) {
  for (const field of releaseFields)
    assert.equal(
      actual[field],
      expected[field],
      "Release changed during pagination: " + field,
    );
}

async function confirmRelease(c, listed, get) {
  // Pagination is not a snapshot. Always scan again, then read the reviewed
  // ID directly after the live branch check. No polling in the witness.
  const repeated = await findRelease(c, get, listed.id);
  assert.ok(repeated, "Release disappeared during pagination");
  sameRelease(repeated, listed);
  await currentMain(c.sha, get);
  const release = await get("releases/" + listed.id);
  sameRelease(release, listed);
  return release;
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
  const listed = await findRelease(c, get, Number(expected.releaseId));
  assert.ok(listed, "Missing release");
  assert.equal(String(listed.id), expected.releaseId);
  assert.equal(listed.body.replaceAll("\r\n", "\n"), claimedNotes(c, expected));
  if (!allowPublished) assert.equal(listed.draft, true);
  return confirmRelease(c, listed, get);
}

// Never infer that a body-only PATCH kept the draft attached to its tag.
// Only the list may lag behind a validated write and a matching direct GET.
// Retry reads alone, and only for absence or the exact pre-write snapshot.
async function writeRelease(c, request, body, isDraft, previous) {
  const data = {
    tag_name: c.tag,
    target_commitish: c.sha,
    name: c.tag,
    draft: isDraft,
    prerelease: false,
    body,
    ...(!isDraft && { make_latest: "true" }),
  };
  assert.ok(await tagState(c, request));
  if (previous) await confirmRelease(c, previous, request);
  const written = await write(
    c,
    request,
    previous ? "releases/" + previous.id : "releases",
    previous ? "PATCH" : "POST",
    data,
  );
  assert.ok(
    Number.isSafeInteger(written.id) && written.id > 0,
    "Invalid release ID",
  );
  if (previous) assert.equal(written.id, previous.id, "Changed release ID");
  for (const key of [
    "tag_name",
    "target_commitish",
    "name",
    "draft",
    "prerelease",
  ])
    assert.equal(
      written[key],
      data[key],
      "Unexpected release write response: " + key,
    );
  assert.equal(written.body.replaceAll("\r\n", "\n"), body);
  for (const wait of [0, 250, 750, 1500, 3000]) {
    if (wait) await delay(wait);
    sameRelease(await request("releases/" + written.id), written);
    const listed = await findRelease(c, request, written.id);
    if (!listed) continue;
    if (previous && releaseFields.every((key) => listed[key] === previous[key]))
      continue;
    sameRelease(listed, written);
    assert.ok(await tagState(c, request));
    return confirmRelease(c, listed, request);
  }
  throw Error("Release list did not converge for ID " + written.id);
}

export async function draft(c, request = api) {
  assert.equal(
    await readReservation(c, request),
    null,
    "Version already reserved",
  );
  const release = await findRelease(c, request);
  if (release) {
    assert.equal(release.draft, true);
    assert.equal(release.body.replaceAll("\r\n", "\n"), c.notes);
  }
  if (!(await tagState(c, request))) {
    assert.equal(release, null, "Release exists without the expected tag");
    await write(c, request, "git/refs", "POST", {
      ref: "refs/tags/" + c.tag,
      sha: c.sha,
    });
    assert.ok(await tagState(c, request));
  } else {
    // An earlier POST may already have succeeded. Never create a second draft.
    assert.ok(release, "Existing tag without a visible draft");
  }
  if (!release)
    assert.equal(
      await findRelease(c, request),
      null,
      "Draft appeared during tag creation",
    );
  const confirmed = release
    ? await confirmRelease(c, release, request)
    : await writeRelease(c, request, c.notes, true);
  console.log(confirmed.html_url, "Release ID", confirmed.id);
  return String(confirmed.id);
}

export async function reserve(c, claim, request = api) {
  assert.ok(await tagState(c, request));
  assert.equal(
    await readReservation(c, request),
    null,
    "Already reserved. Use verify only.",
  );
  const release = await findRelease(c, request, Number(claim.releaseId));
  assert.equal(release?.draft, true);
  assert.equal(String(release.id), claim.releaseId);
  assert.equal(release.body.replaceAll("\r\n", "\n"), c.notes);
  await confirmRelease(c, release, request);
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
  await writeRelease(c, request, claimedNotes(c, claim), true, release);
  await checkDraft(c, claim, request);
}

export async function finalize(c, claim, request = api) {
  const release = await checkDraft(c, claim, request, true);
  if (release.draft)
    await writeRelease(c, request, claimedNotes(c, claim), false, release);
  const result = await checkDraft(c, claim, request, true);
  assert.equal(result.draft, false);
  console.log(result.html_url);
}
