# Release Paper

Only `packages/paper` publishes, as the public ESM package `@takazudo/zudo-pgen-paper`. The root and both apps stay private. Stable releases use `latest` and `vX.Y.Z`. No merge, push or tag triggers publication or deployment. The shared Claude and Codex skill is `l-make-release`.

## Owner setup

These are owner prerequisites. Check the actual repository settings directly, including any inherited policy. A 403 while reading variables leaves their state unknown. Stop if any protection cannot be confirmed.

- **Settings → Rules → Rulesets** in Takazudo/zudo-pgen-paper. On `main`, require a PR and an up-to-date `check` from GitHub Actions. Block force pushes, deletion and bypass. The required approval count is zero. Record independent review of the exact head on the PR before merging. Allow two-parent merge commits. Review workflow and release-script changes as privileged changes. Before every GitHub release write, npm upload and Worker deployment, the workflow checks GitHub's live main branch is protected and still points at the qualified SHA. Keep main frozen until verification.
- Protect tag patterns `v*` and `paper-upload/v*` from updates, force pushes and deletion. Allow the repository Actions token to create the exact release and reservation tags and manage Releases. Restrict other creation where the repository supports it. Never grant an update or deletion bypass to release jobs.
- **Settings → Environments**. Create four protected environments `paper-release` (tags, drafts, reservation and finalization), `npm-production` (private draft witness and OIDC upload), `paper-docs` and `paper-demo` (one Worker each). Restrict each environment to the **branch** `main` and disallow administrator bypass. None has required reviewers. Jobs can start immediately after dispatch. Cancel unexpected runs. Keep `paper-rehearsal` credential-free.
- **Settings → Secrets and variables → Actions → Variables**. Keep all release variables **unset** through development. After independent [P09](https://github.com/Takazudo/zudo-pgen-paper/issues/10) qualification and explicit owner authorization for the release, record the full reviewed head in `PAPER_REVIEWED_HEAD` and its accepted main merge in `PAPER_QUALIFIED_SHA`. The latter also gates each site. Set `PAPER_NPM_MAINTAINER` to the actual npm username verified by the owner against the package owner list and reservation account. Never infer it from the GitHub name. Record review and pre-release runtime, guest, compatibility and site evidence on the PR. Clear variables after completion or withdrawal. Live verification remains open until actual results exist.
- Use GitHub-hosted runners and allow two concurrent jobs for the upload. Only the npm job gets `id-token: write`. It reads the admitted archive, compares SHA-512 again, and uses npm with lifecycle scripts disabled. No installation runs in this job. Never add an npm token, login, publish directly from a session, or create a tag manually.

### First npm registration

Confirm the package and scope with the owner. An HTTP 404 alone cannot establish availability. Skip reservation for an existing package. The [trusted publisher settings](https://docs.npmjs.com/trusted-publishers/) are package-specific. A new name needs a package page before configuration.

If absent, **only the owner**, with npm scope access, 2FA and explicit approval for the public reservation, can bootstrap it from a trusted local machine. [npm staged publishing](https://docs.npmjs.com/staged-publishing/) creates a **public** `0.0.0-stage` placeholder for a new package. In an empty directory use a minimal reservation manifest with this package name, version `0.0.1`, public access, repository URL and a reservation README only. Inspect the file list, then stage it using `npm stage publish --access public`. Do not approve the reservation or include product bytes. Record the stage ID. Confirm the public placeholder, registry document, ownership and package Settings before continuing. If unavailable, stop with the owner. Reject the unused staged reservation after the official version is verified.

Immediately before an authorized release, on npmjs.com under **Package → Settings → Trusted publishing → GitHub Actions**, configure the following.

| Field                | Value                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| Organization or user | Takazudo                                                                                                   |
| Repository           | zudo-pgen-paper                                                                                            |
| Workflow filename    | release-actions.yml                                                                                        |
| Environment          | npm-production                                                                                             |
| Allowed actions      | Enable direct npm publish. Leave dist-tag management off. Staging is automatic and unused by the workflow. |

Use the exact filename after it exists on main. npm requires the first successful publish within **two days** of setup. Recreate expired configurations. A real successful release with the expected trusted publisher and provenance demonstrates OIDC. Consider restricting conventional publishing to 2FA with tokens disallowed after verifying it.

## Candidate and release PR

Use Linux, Node 26.15.0 and its npm. Start clean. Fetch main and check for an existing release, PR or pending workflow. Review changes since the previous tag. Follow [CONTRACT.md](CONTRACT.md) for SemVer and migration notes. Use a minor bump for features and 0.x breaking changes, a major bump for stable breaking changes and a patch for compatible fixes. The bootstrap version may be used unchanged for the first candidate only.

Write user-facing notes to an external Markdown file using headings at level three or below. Include compatibility, migration and limitations. Example for the initial version, only when authorized:

```sh
git fetch origin main
git switch -c release/0.1.0 origin/main
npm ci
node scripts/release/release.mjs prepare 0.1.0 ../notes.md
npm ci
npm run check
node --test scripts/release/*.test.mjs
node scripts/test-pack.mjs ../paper.tgz
node scripts/release/release.mjs check ../paper.tgz
git status --short
git diff --check
```

For later versions pass the exact stable version or `patch`, `minor` or `major` on the corresponding `release/X.Y.Z` branch. Prepare updates the package, exact app pins, root lockfile, changelog and `release-candidate.json` with base SHA and tarball integrity. Review the entire diff, including new files. The pack check normalizes private staging permissions, compares two packs, verifies exports and installed bytes, and exercises an offline strict TypeScript, Node and Worker consumer without DOM ambient types.

Commit only those release files in **one** commit from the frozen base. Push the branch and open a draft PR against main, linking the release issue and recording base, head, digest, test results and migration notes. Obtain independent review on that head. Require the executed candidate step in `check.yml` for the PR. Record run ID and attempt. If the base, build inputs or reviewed head change, prepare and review a fresh candidate. Merge normally with a merge commit after independent review and successful checks. Require identical candidate and integration trees, parents in base/head order and a green push check for the exact merge SHA. Record the second run ID and attempt.

## Actions stages

Use **Actions → Paper release → Run workflow** on main with the same inputs throughout. Set `version` without v, `pr` to the release PR number, `candidate` and `integration` to their full SHAs, and `pr_run` and `main_run` to the respective `ID/attempt` strings. Dispatch only authorized stages with the exact reviewed inputs. GitHub does not pause for environment approval. Check the job conclusions, logs and summary before proceeding. A skipped job does not establish success.

1. `admit` is read-only. Rebuild, compare the candidate digest, query the merged PR and commit trees, verify executed CI steps for both exact runs and attempts, and check tag and registry state. Missing package metadata blocks admission.
2. `tag` repeats admission, creates or confirms the lightweight tag at the accepted merge and checks one draft with the changelog entry. Inspect the tag and draft and record its numeric release ID. All private release searches require a unique match across every page.
3. **Freeze the reviewed draft and release list before dispatching `publish`.** Supply the reviewed numeric `release_id`. Keep main frozen through verification. One protected, create-only annotated tag `paper-upload/vX.Y.Z` records the numeric release ID, original workflow run, attempt 1, release tag, SHA and integrity. A hidden marker on the draft binds the same release and run. Any reservation blocks another upload, even if the draft is removed.
4. After reservation, the witness and upload jobs run in parallel in `npm-production`. Allow only this workflow's reservation marker and finalization. Do not edit, publish, delete, recreate or add drafts or releases during the upload. Keep this freeze through readback. GitHub [limits draft listings](https://docs.github.com/en/rest/releases/releases#list-releases) to push-capable readers. The OIDC job performs slow registry, archive and reservation checks first. The separate witness waits for the upload step, verifies the protected claim, scans all release pages twice, checks live main and reads the exact draft ID again. The upload guard allows at most eight seconds from the start of the validation step including pagination, and at most three seconds from completion. Missing, inconsistent or stale evidence stops submission. After confirmation it starts npm immediately.
5. The read-only audit job polls npm and compares maintainer, GitHub publisher, version, latest, integrity, repository, workflow, main ref, commit, SLSA subject and **original** invocation. It installs the exact version without scripts into a fresh consumer. [npm audit signatures](https://docs.npmjs.com/viewing-package-provenance/) must verify the registry signature and the matching provenance bundle. Finalization requires a successful audit for the same protected reservation, a fresh registry check, the matching draft and unchanged main before it publishes the GitHub Release.

Repeat consumer tests against the registry install and confirm the public release, tag and issuer independently. Save URLs and results in the release issue.

### Check GitHub release identity

The release ID, title, tag name and protected Git ref must all agree. GitHub's [release update endpoint](https://docs.github.com/en/rest/releases/releases#update-a-release) accepts an explicit tag and target. An existing tag determines its own commit, so the workflow also checks the lightweight ref against the integration SHA. Both the marker update and finalization PATCH the reviewed numeric ID with the full tag, target SHA, title, body, draft state and prerelease flag. A matching title or URL alone cannot establish identity. Stop on a temporary `untagged-…` tag for the reviewed ID or title. Never repair it by editing the draft or moving the tag.

After a release write, the workflow checks the returned record and [reads the exact ID](https://docs.github.com/en/rest/releases/releases#get-a-release). Only the list may lag. The workflow makes up to five readback attempts if the record is missing from the list or still exactly matches the pre-write snapshot. It never repeats the write. Success requires two complete matching scans, protected main and a final matching ID read. Conflicts, duplicates, failed reads and exhausted attempts stop the job. The timed witness never polls for list convergence.

## Recovery and withdrawal

GitHub reads and npm publication cannot be atomic. The time limits apply to the final decision to start npm. A change after the last GitHub read or a request already in flight may escape cancellation. If anything changes, withdraw immediately and investigate both services. Never retry or resubmit after an uncertain result.

- **Already published**. Use a fresh `verify` dispatch with the original inputs and `release_id`. It verifies without any write job. For missing GitHub finalization only, use `recover` with the same evidence. This path runs the same independent audit and finalization in `paper-release` without creating a new reservation or performing an OIDC upload. Both require the original published version and original reservation, including its run and attempt. A replacement invocation is invalid.
- **Changed main**. From the accepted checkout, with read-only GitHub API access via `GH_TOKEN` and the confirmed `PAPER_NPM_MAINTAINER`, run `node scripts/release/release.mjs status <merge-sha>`. This verifies npm using the protected original reservation without changing main or the registry. Keep finalization blocked if main moved.
- **Interrupted attempt**. All reruns are rejected. A fresh `tag` dispatch can confirm an unreserved, visible draft and its exact tag. If only the tag is visible, stop and investigate the original write. Never create a replacement draft on an uncertain result. If an upload was reserved, never remove the marker, move a tag, repeat publication or repair a channel automatically. Unknown registry state (including a 404), failed signature verification or a conflict requires investigation. Even after confirming a reserved upload never reached npm, the same version cannot be retried. Prepare a new version and repeat independent review, qualification and release authorization.
- **Withdraw authorization**. Immediately cancel all queued, waiting and running release and site workflows. On main, `stage=withdraw` with the same release inputs cancels the release concurrency group. In Workers dispatch `withdraw=true` separately for each affected site. Clear all three variables. Variables may already have been captured when a run queued, so clearing them alone is insufficient. Confirm actual cancellations and check the registry, refs, drafts and deployed versions for any completed effects. Do not resume any withdrawn run.

For [the interrupted 0.1.0 release](https://github.com/Takazudo/zudo-pgen-paper/issues/23), retain the tag, reservation and marked draft unchanged. Never submit 0.1.0 again. After the repair is reviewed and merged, the next authorized candidate can use 0.1.1 on a fresh frozen base. Confirm the registry and original reservation first. Use a separate release PR and new run evidence. The new version needs its own tag, draft ID and reservation. Do not reuse an earlier upload claim.

## Separate site deployments

`workers.yml` is dispatch-only on main. Choose one target. Leave `deploy` false for a credential-free rehearsal. Dispatch with `deploy=true` only when authorized for that site and the qualified SHA. The deployment job checks for built HTML and credentials in the selected site's environment. Provide `CLOUDFLARE_ACCOUNT_ID` and a scoped `CLOUDFLARE_API_TOKEN` there only. Confirm Workers Scripts edit and permission to attach the exact custom domain in the zudolab.dev zone, existing DNS ownership and absence of conflicting routes.

| Target | Environment | Worker               | Assets         | Public URL                               |
| ------ | ----------- | -------------------- | -------------- | ---------------------------------------- |
| docs   | paper-docs  | zudo-pgen-paper      | apps/docs/dist | https://zudo-pgen-paper.zudolab.dev      |
| demo   | paper-demo  | zudo-pgen-paper-demo | apps/demo/dist | https://zudo-pgen-paper-demo.zudolab.dev |

After `npm run build`, run `bash scripts/release/workers/rehearse.sh docs` or substitute `demo`. It installs the separately locked [Cloudflare CLI](https://developers.cloudflare.com/cf/projects/) in a temporary directory and checks the dry-run Worker identity and domain. Only the selected site's deployment job uses that prebuilt output with credentials. Verify the actual routes, locales, Playground, demo, assets and Worker version after deployment. Record each URL and deployment independently of npm. A JSON-only build is rehearsal-only.
