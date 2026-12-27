# Release Paper

Only `packages/paper` publishes, as the public ESM package `@takazudo/zudo-pgen-paper`. The root and both apps stay private. Stable releases use `latest` and `vX.Y.Z`. Start [l-release](.agents/skills/l-release/SKILL.md) (legacy `l-make-release`) and complete its frozen integration before candidate preparation. After the develop cutover always select main explicitly for exceptional dispatches and Workers. Keep the default branch workflow definitions synchronized via reviewed PRs. A normal merge of a qualified release PR starts automatic publication. Code-only pushes, tags and site changes leave publication on hold. No ordinary release needs manual stage dispatches, variable changes or repeated owner confirmation. Sites have separate authorization.

## Owner setup

These are owner prerequisites. Check the actual repository settings directly, including any inherited policy. A 403 while reading variables leaves their state unknown. Stop if any protection cannot be confirmed.

- **Settings → Rules → Rulesets** in Takazudo/zudo-pgen-paper. On `main`, require a PR and an up-to-date `check` from GitHub Actions. Block force pushes, deletion and bypass. The required approval count is zero. Record independent review of the exact head on the PR before merging. Allow two-parent merge commits. Review workflow and release-script changes as privileged changes. Before every GitHub release write, npm upload and Worker deployment, the workflow checks GitHub's live main branch is protected and still points at the qualified SHA. Keep main frozen until verification.
- Protect tag patterns `v*` and `paper-upload/v*` from updates, force pushes and deletion. Allow the repository Actions token to create the exact release and reservation tags and manage Releases. Restrict other creation where the repository supports it. Never grant an update or deletion bypass to release jobs.
- **Settings → Environments**. Create four protected environments `paper-release` (tags, drafts, reservation and finalization), `npm-production` (private draft witness and OIDC upload), `paper-docs` and `paper-demo` (one Worker each). Restrict each environment to the **branch** `main` and disallow administrator bypass. None has required reviewers. Jobs can start immediately after admission. Cancel unexpected runs. Keep `paper-rehearsal` credential-free.
- Verify the approved npm maintainer `takazudo` against the actual package owner list and registration account. The workflow pins this public name in source. A change requires separate review. Keep `PAPER_QUALIFIED_SHA` and `PAPER_REVIEWED_HEAD` unset for normal releases. Only exceptional GitHub finalization recovery uses this pair. Site deployments still require the qualified SHA. Ordinary releases ignore any old maintainer variable.
- The release manager qualifies an independent agent's review of the exact candidate. The manager and candidate agent can use the same owner account. GitHub verifies the account, the signed merge and the exact evidence binding. The manager is responsible for the truth and independence of the review. GitHub cannot identify which session used a shared login. This process requires no second human account, environment approval or extra user confirmation.
- Use GitHub-hosted runners and allow two concurrent jobs for the upload. Only the npm job gets `id-token: write`. It reads the admitted archive, compares SHA-512 again, and uses npm with lifecycle scripts disabled. No installation runs in this job. Never add an npm token, login, publish directly from a session, or create a tag manually.

### First npm registration

Confirm the package and scope with the owner. An HTTP 404 alone cannot establish availability. Skip reservation for an existing package. The [trusted publisher settings](https://docs.npmjs.com/trusted-publishers/) are package-specific. A new name needs a package page before configuration.

If absent, **only the owner**, with npm scope access, 2FA and explicit approval for the public reservation, can bootstrap it from a trusted local machine. [npm staged publishing](https://docs.npmjs.com/staged-publishing/) creates a **public** `0.0.0-stage` placeholder for a new package. In an empty directory use a minimal reservation manifest with this package name, version `0.0.1`, public access, repository URL and a reservation README only. Inspect the file list, then stage it using `npm stage publish --access public`. Do not approve the reservation or include product bytes. Record the stage ID. Confirm the public placeholder, registry document, ownership and package Settings before continuing. If unavailable, stop with the owner. Reject the unused staged reservation after the official version is verified.

For initial setup, configure **Package → Settings → Trusted publishing → GitHub Actions** on npmjs.com. Verify the existing binding for subsequent releases.

| Field                | Value                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| Organization or user | Takazudo                                                                                                   |
| Repository           | zudo-pgen-paper                                                                                            |
| Workflow filename    | release-actions.yml                                                                                        |
| Environment          | npm-production                                                                                             |
| Allowed actions      | Enable direct npm publish. Leave dist-tag management off. Staging is automatic and unused by the workflow. |

Use the exact filename after it exists on main. npm requires the first successful publish within **two days** of setup. Recreate expired configurations. A real successful release with the expected trusted publisher and provenance demonstrates OIDC. Consider restricting conventional publishing to 2FA with tokens disallowed after verifying it.

## Candidate and release PR

Use Linux, Node 26.15.0 and its npm. Start clean on main. Check for an existing release, PR or pending workflow. Identify the last verified published tag from the registry and GitHub Release. Inspect integrated PRs, commits and diffs through current main. Follow [CONTRACT.md](CONTRACT.md) for SemVer and migration notes. Use a minor bump for features and 0.x breaking changes, a major bump for stable breaking changes and a patch for compatible fixes.

Write external Markdown notes for the integrated changes using headings at level three or below. Include compatibility, migration and limitations. For a patch release, with the verified tag and chosen version supplied as `LAST_TAG` and `VERSION`, use the following sequence.

```sh
git fetch origin main --tags
git switch main
git merge --ff-only origin/main
git status --short
git log --oneline "$LAST_TAG"..HEAD
git diff --stat "$LAST_TAG"..HEAD
git switch -c "release/$VERSION" origin/main
npm ci
node scripts/release/release.mjs prepare "$VERSION" ../notes.md
npm ci
npm run check
node --test scripts/release/*.test.mjs
node scripts/test-pack.mjs ../paper.tgz
node scripts/release/release.mjs check ../paper.tgz
git status --short
git diff --check
```

Pass the exact stable version or `patch`, `minor` or `major` on the corresponding `release/X.Y.Z` branch. Prepare updates the package, exact app pins, root lockfile, changelog and `release-candidate.json` with base SHA and tarball integrity. Review the entire diff, including new files. The pack check normalizes private staging permissions, compares two packs, verifies exports and installed bytes, and exercises an offline strict TypeScript, Node and Worker consumer without DOM ambient types.

Commit only those **six** files in **one** commit from the frozen base. Push the branch and open a draft PR against main, linking the issue and recording base, head, tree, digest, tests and migration notes. Require the first attempt of the PR check to succeed with workspace checks, release tests and candidate verification actually executed. Record its run and job IDs. If inputs change, prepare and review a fresh candidate.

### Manager qualification and normal merge

1. The manager checks the independent agent's actual review and [P09](https://github.com/Takazudo/zudo-pgen-paper/issues/10) evidence, including runtime, guest, compatibility, package and site checks. Require a pass for the exact repository, PR, version, base, candidate SHA, tree, archive integrity and PR CI. Resolve all objections first. Retain the review privately with its opaque reference and hash its exact bytes with SHA-256. Never include private evidence or session identifiers in the PR.
2. On the clean reviewed candidate checkout, set `PR`, `PR_RUN`, `PR_JOB` to the numeric PR, first-attempt Actions run and executed `check` job IDs. Set `REVIEW_SHA256` to the lowercase hex evidence digest. Generate the receipt **outside** the six files. The formatter only writes the canonical one-line UTF-8 body to stdout and its SHA-256 to stderr.

   ```sh
   node scripts/release/release.mjs receipt "$PR" "$PR_RUN" "$PR_JOB" "$REVIEW_SHA256" > ../qualification.txt
   ```

3. After CI completion the manager posts that exact body once as an owner-account PR conversation comment. Read the comment back by numeric ID. Verify exact bytes including absence of a trailing newline, digest, owner, current head, tree and CI. Check the full conversation for conflicting decisions. The receipt must be visible, unedited and dated strictly before the merge. Keep its ID and digest. On ambiguity stop. Never replace or edit a receipt.
4. **The normal owner-account merge is the publication decision.** Freeze main, qualification and release list through verification. After confirming the current base and checks, use GitHub's [merge endpoint](https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request) with `merge_method` set to `merge`, `sha` set to the exact candidate head and the following exact `commit_title` and single-line `commit_message`. Substitute the PR number, stable version, numeric comment ID and lowercase receipt SHA-256. The second digest covers the full comment body including the review digest.

   ```text
   Merge pull request #N from Takazudo/release/X.Y.Z

   Paper-Qualification-v1 COMMENT_ID RECEIPT_SHA256
   ```

5. Confirm GitHub verified the signature on this two-parent merge and started the push workflow. No squash, rebase, merge queue, bypass or workflow-token merge. Do not manually start publication if the workflow did not run. Release PRs stay separate from framework and product changes.

## Automatic Actions sequence

`release-actions.yml` listens for pushes changing `release-candidate.json` on main. A code-only push runs ordinary checks and leaves the old receipt untouched. Even if the path filter is inconclusive, the workflow rejects an unchanged or stale receipt. The only dispatch options are for verification, exceptional recovery and cancellation. Record the PR and main check IDs, release run ID, attempts, job results and numeric release ID. A skipped job cannot establish success.

1. Read-only admission rebuilds and tests the archive, checks its digest and limits the delta to the exact version bump, app pins, lock entries, new changelog entry and receipt. It binds the unforced main push to one same-repository merged PR on `release/X.Y.Z`, the frozen base, one candidate commit, ordered base/head parents, identical trees, owner merger and manager qualification bound by the verified merge message. It checks live protected main before and after collecting evidence.
2. The workflow finds the unique first-attempt PR and main runs of `check.yml` by event and SHA. Their workflow-generated names bind each to its PR number or main and exact SHA. The PR check must have completed before merge. Both runs must have executed workspace checks, release tests and candidate verification. A unique first-attempt release push run must match this invocation. Missing index entries or pending CI get at most 60 reads per lookup, five seconds apart within job timeouts. Ambiguity, failed reads, incomplete comment or latest-review listings (over 100 items), unresolved change requests, reruns and stale or skipped evidence stop admission. GraphQL checks the qualification history fields and REST confirms the exact ID. The job retains canonical JSON in its output and run summary, including qualification ID and digests, candidate identity, integration SHA, both CI run IDs, attempts and executed job IDs, and the release run and attempt.
3. The `paper-release` job repeats admission before writing and again before reserving. Both comparisons must match the original JSON byte for byte. It requires fresh tag, reservation and registry state. It creates the lightweight tag and one draft from the reviewed entry, confirms the numeric ID and reserves the upload. A protected create-only annotated tag `paper-upload/vX.Y.Z` records that ID, the original workflow run, attempt 1, release tag, SHA and integrity. A hidden marker on the draft binds the same release and run. Any reservation blocks another upload, even if the draft is removed. Only the confirmed ID flows to subsequent jobs.
4. After reservation, the witness and upload jobs run in parallel in `npm-production`. Allow only this workflow's reservation marker and finalization. Do not edit, publish, delete, recreate or add drafts or releases during the upload. Keep this freeze through readback. GitHub [limits draft listings](https://docs.github.com/en/rest/releases/releases#list-releases) to push-capable readers. The OIDC job performs slow registry, archive and reservation checks first. The separate witness waits for the upload step, rechecks the original live qualification within the same timed step, verifies the protected claim, scans all release pages twice, checks live main and reads the exact draft ID again. The upload guard allows at most eight seconds from the start of the validation step including pagination, and at most three seconds from completion. Missing, inconsistent or stale evidence stops submission. After confirmation it starts npm immediately.
5. The read-only audit job polls npm and compares maintainer, GitHub publisher, version, latest, integrity, repository, workflow, main ref, commit, SLSA subject and **original** invocation. It installs the exact version without scripts into a fresh consumer. [npm audit signatures](https://docs.npmjs.com/viewing-package-provenance/) must verify the registry signature and the matching provenance bundle. Finalization requires a successful audit for the same protected reservation, a fresh registry check, the matching draft and unchanged main before it publishes the GitHub Release.

Repeat consumer tests against the registry install and confirm the public release, tag and issuer independently. Save URLs and results in the release issue.

### Check GitHub release identity

The release ID, title, tag name and protected Git ref must all agree. GitHub's [release update endpoint](https://docs.github.com/en/rest/releases/releases#update-a-release) accepts an explicit tag and target. An existing tag determines its own commit, so the workflow also checks the lightweight ref against the integration SHA. Both the marker update and finalization PATCH the reviewed numeric ID with the full tag, target SHA, title, body, draft state and prerelease flag. A matching title or URL alone cannot establish identity. Stop on a temporary `untagged-…` tag for the reviewed ID or title. Never repair it by editing the draft or moving the tag.

After a release write, the workflow checks the returned record and [reads the exact ID](https://docs.github.com/en/rest/releases/releases#get-a-release). Only the list may lag. The workflow makes up to five readback attempts if the record is missing from the list or still exactly matches the pre-write snapshot. It never repeats the write. Success requires two complete matching scans, protected main and a final matching ID read. Conflicts, duplicates, failed reads and exhausted attempts stop the job. The timed witness never polls for list convergence.

## Recovery and withdrawal

GitHub reads and npm publication cannot be atomic. The time limits apply to the final decision to start npm. A change after the last GitHub read or a request already in flight may escape cancellation. If anything changes, withdraw immediately and investigate both services. Never retry or resubmit after an uncertain result.

- **Already published**. On the unchanged integration commit, dispatch `verify` on main with the original `version` without v, `pr` number, `candidate` head SHA, `integration` merge SHA, `pr_run` and `main_run` check IDs in `ID/attempt` format and numeric `release_id`. It verifies without any write job. For missing GitHub finalization only, the owner can temporarily set `PAPER_QUALIFIED_SHA` to the accepted integration and `PAPER_REVIEWED_HEAD` to the reviewed head, then use `recover` with the same evidence. Clear the variables afterward. This path runs the same independent audit and finalization in `paper-release` without creating a new reservation or performing an OIDC upload. Both require the original published version and original reservation, including its run and attempt. A replacement invocation is invalid.
- **Changed main**. From the accepted checkout, with read-only GitHub API access via `GH_TOKEN` and the confirmed `PAPER_NPM_MAINTAINER`, run `node scripts/release/release.mjs status <merge-sha>`. This verifies npm using the protected original reservation without changing main or the registry. Keep finalization blocked if main moved.
- **Interrupted attempt**. All reruns are rejected. Inspect the original run, tag, draft and immutable claim. Never create a replacement draft on an uncertain result. If an upload was reserved, never remove the marker, move a tag, repeat publication or repair a channel automatically. Unknown registry state (including a 404), failed signature verification or a conflict requires investigation. Even after confirming a reserved upload never reached npm, the same version cannot be retried. Prepare a new version and repeat qualification and independent review.
- **Withdraw authorization**. Immediately cancel all queued, waiting and running release and site workflows. Record withdrawal as a separate PR comment with the single line `Paper-Withdrawal-v1 COMMENT_ID`. Leave the original receipt and the withdrawal in place. Any second qualification or withdrawal marker blocks admission and the upload witness. A deleted comment or a change after the last read may escape detection. Always verify cancellation directly. On main, `stage=withdraw` with the same release inputs cancels the release concurrency group. In Workers dispatch `withdraw=true` separately for each affected site. Clear any exceptional recovery or deployment variables. Variables may already have been captured when a run queued, so clearing them alone is insufficient. Confirm actual cancellations and check the registry, refs, drafts and deployed versions for any completed effects. Do not resume any withdrawn run.

For [the interrupted 0.1.0 release](https://github.com/Takazudo/zudo-pgen-paper/issues/23), retain the tag, reservation and marked draft unchanged. Never submit 0.1.0 again. Keep the published 0.1.1 release and its original reservation unchanged. Do not approve the staged 0.0.1 name reservation.

## Separate site deployments

`workers.yml` is dispatch-only on main. Choose one target. Leave `deploy` false for a credential-free rehearsal. Dispatch with `deploy=true` only when authorized for that site and the qualified SHA. The deployment job checks for built HTML and credentials in the selected site's environment. Provide `CLOUDFLARE_ACCOUNT_ID` and a scoped `CLOUDFLARE_API_TOKEN` there only. Confirm Workers Scripts edit and permission to attach the exact custom domain in the zudolab.dev zone, existing DNS ownership and absence of conflicting routes.

| Target | Environment | Worker               | Assets         | Public URL                               |
| ------ | ----------- | -------------------- | -------------- | ---------------------------------------- |
| docs   | paper-docs  | zudo-pgen-paper      | apps/docs/dist | https://zudo-pgen-paper.zudolab.dev      |
| demo   | paper-demo  | zudo-pgen-paper-demo | apps/demo/dist | https://zudo-pgen-paper-demo.zudolab.dev |

After `npm run build`, run `bash scripts/release/workers/rehearse.sh docs` or substitute `demo`. It installs the separately locked [Cloudflare CLI](https://developers.cloudflare.com/cf/projects/) in a temporary directory and checks the dry-run Worker identity and domain. Only the selected site's deployment job uses that prebuilt output with credentials. Verify the actual routes, locales, Playground, demo, assets and Worker version after deployment. Record each URL and deployment independently of npm. A JSON-only build is rehearsal-only.
