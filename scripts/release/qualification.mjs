import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { repository } from "./package.mjs";
import { api } from "./github.mjs";

const marker = "Paper-Qualification-v1 ";
export const digest = (body) => createHash("sha256").update(body).digest("hex");

export function receipt(c, pr, head, tree, ci, reviewSha256) {
  for (const id of [pr, ci.run, ci.job])
    assert.ok(Number.isSafeInteger(id) && id > 0);
  assert.equal(ci.attempt, 1);
  for (const hash of [c.base, head, tree]) assert.match(hash, /^[a-f0-9]{40}$/);
  assert.match(reviewSha256, /^[a-f0-9]{64}$/);
  return (
    marker +
    JSON.stringify({
      repository,
      pr,
      version: c.version,
      base: c.base,
      head,
      tree,
      integrity: c.integrity,
      ci: { run: ci.run, attempt: 1, job: ci.job },
      decision: "qualified",
      reviewSha256,
    })
  );
}

// Local formatting only. The manager verifies the actual independent review,
// checks the returned GitHub comment and binds its ID and digest in the merge.
export function formatReceipt(c, pr, run, job, reviewSha256) {
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8" }).trim();
  assert.equal(git("status", "--porcelain"), "");
  assert.equal(git("show", "-s", "--format=%P", "HEAD"), c.base);
  const body = receipt(
    c,
    Number(pr),
    git("rev-parse", "HEAD"),
    git("rev-parse", "HEAD^{tree}"),
    { run: Number(run), job: Number(job), attempt: 1 },
    reviewSha256,
  );
  process.stdout.write(body);
  console.error("Receipt SHA-256", digest(body));
}

// REST updated_at alone cannot distinguish an edit in the creation second.
export async function comments(pr) {
  const [owner, name] = repository.split("/");
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: "Bearer " + process.env.GH_TOKEN,
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
    },
    body: JSON.stringify({
      variables: { owner, name, pr },
      query: `query($owner:String!, $name:String!, $pr:Int!) {
      repository(owner:$owner, name:$name) {
        pullRequest(number:$pr) {
          latestReviews(first:100) {
            totalCount pageInfo { hasNextPage } nodes { state }
          }
          latestOpinionatedReviews(first:100) {
            totalCount pageInfo { hasNextPage } nodes { state }
          }
          comments(first:100) {
            totalCount pageInfo { hasNextPage }
            nodes {
              fullDatabaseId url body createdAt updatedAt lastEditedAt isMinimized
              authorAssociation author { login ... on User { databaseId } }
            }
          }
        }
      }
    }`,
    }),
  });
  assert.ok(response.ok, "Cannot read PR qualification");
  const result = await response.json();
  assert.ok(!result.errors, "Incomplete PR qualification response");
  return result.data.repository.pullRequest;
}

export async function liveReceipt(a, get = api, list = comments) {
  const {
    comments: page,
    latestReviews,
    latestOpinionatedReviews,
  } = await list(a.pr);
  // A COMMENTED review can supersede a reviewer's latest entry without
  // resolving their last formal CHANGES_REQUESTED decision.
  for (const [reviews, allowed] of [
    [latestReviews, ["APPROVED", "COMMENTED", "DISMISSED"]],
    [latestOpinionatedReviews, ["APPROVED", "DISMISSED"]],
  ]) {
    assert.equal(reviews.pageInfo.hasNextPage, false);
    assert.equal(reviews.totalCount, reviews.nodes.length);
    for (const review of reviews.nodes)
      assert.ok(allowed.includes(review.state), "Unresolved review");
  }

  assert.equal(page.pageInfo.hasNextPage, false);
  assert.equal(page.totalCount, page.nodes.length);
  const matches = page.nodes.filter((node) => {
    assert.equal(typeof node.body, "string");
    return /^\s*Paper-(?:Qualification|Withdrawal)\b/im.test(node.body);
  });
  assert.equal(
    matches.length,
    1,
    "Missing, withdrawn or ambiguous qualification",
  );
  const [node] = matches;
  assert.ok(node.body.startsWith(marker), "Qualification withdrawn");
  assert.match(node.fullDatabaseId, /^[1-9]\d*$/);
  assert.equal(
    node.url,
    "https://github.com/" +
      repository +
      "/pull/" +
      a.pr +
      "#issuecomment-" +
      node.fullDatabaseId,
  );
  assert.equal(node.author.login, "Takazudo");
  assert.equal(node.author.databaseId, a.owner);
  assert.equal(node.authorAssociation, "OWNER");
  assert.equal(node.isMinimized, false);
  assert.equal(node.lastEditedAt, null);
  assert.equal(node.createdAt, node.updatedAt);
  assert.ok(
    Date.parse(a.prCompleted) <= Date.parse(node.createdAt) &&
      Date.parse(node.createdAt) < Date.parse(a.mergedAt),
    "Qualification must follow CI and precede merge",
  );
  let reviewSha256;
  try {
    reviewSha256 = JSON.parse(node.body.slice(marker.length)).reviewSha256;
  } catch {
    throw Error("Invalid qualification JSON");
  }
  const body = receipt(a, a.pr, a.head, a.tree, a.prCI, reviewSha256);
  assert.ok(node.body === body, "Qualification does not match the candidate");
  const record = {
    id: node.fullDatabaseId,
    digest: digest(body),
    reviewSha256,
    createdAt: node.createdAt,
  };
  if (a.qualification)
    assert.deepEqual(record, a.qualification, "Qualification changed");
  const direct = await get("issues/comments/" + record.id);
  assert.equal(String(direct.id), record.id);
  assert.equal(direct.html_url, node.url);
  assert.equal(direct.user.id, a.owner);
  assert.equal(direct.created_at, node.createdAt);
  assert.equal(direct.updated_at, node.createdAt);
  assert.ok(direct.body === body, "Qualification changed during readback");
  return record;
}

export function verifyMerge(merge, a) {
  assert.equal(
    merge.verification.verified,
    true,
    "Require a verified merge commit",
  );
  const title =
    "Merge pull request #" + a.pr + " from Takazudo/release/" + a.version;
  const { id, digest } = a.qualification;
  assert.equal(
    merge.message,
    title + "\n\n" + marker + id + " " + digest,
    "Merge must bind the exact qualification",
  );
}

export function matchAdmission(actual, retained) {
  assert.equal(
    JSON.stringify(actual),
    retained,
    "Admission changed before reservation",
  );
}
