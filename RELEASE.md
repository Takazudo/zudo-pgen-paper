# Release Paper

Only `packages/paper` publishes, as the public ESM package `@takazudo/zudo-pgen-paper`. The root and both apps stay private. Stable releases use `latest` and `vX.Y.Z`. No merge, push or tag triggers publication or deployment. The shared Claude and Codex skill is `l-make-release`.

## Owner setup

Keep the write gates unset during development. Complete independent [P09](https://github.com/Takazudo/zudo-pgen-paper/issues/10) qualification of the release source before enabling writes. Record the independent review, required approvals, runtime and guest checks, compatibility results and site evidence on the release PR. Post-publication verification remains open until the live results exist.

- In **Takazudo/zudo-pgen-paper**, protect main and require the `check` job and normal review. Allow merge commits for release PRs. Protect `v*` against movement and deletion. The Actions token must be able to create those refs and manage Releases. A permissions failure goes to the owner.
- Configure main-only environments `paper-release` (tag, draft, upload reservation), `npm-production` (OIDC), `paper-docs` and `paper-demo` (one Worker each) with required reviewers. Keep `paper-rehearsal` credential-free. Confirm protections are active before setting any gate.
- Only after qualification and review, set repository Actions variables `PAPER_REVIEWED_HEAD` to the approved release PR head and `PAPER_QUALIFIED_SHA` to its accepted merge on main, both full SHAs. The latter also gates Worker deployment. Clear both after completion or withdrawal. An approval must refer to the exact commits. Freeze main during the release.
- Use GitHub-hosted runners. Only the npm job gets `id-token: write`. It downloads the admitted artifact, compares SHA-512 again, and uses npm with lifecycle scripts disabled. No installation runs in this job. Never add an npm token, login, publish directly from a session, or create a tag manually.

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

Commit only those release files in **one** commit from the frozen base. Push the branch and open a draft PR against main, linking the release issue and recording base, head, digest, test results and migration notes. Obtain independent review on that head. Require the executed candidate step in `check.yml` for the PR. Record run ID and attempt. If the base, build inputs or reviewed head change, prepare and review a fresh candidate. Merge normally with a merge commit after approvals and checks. Require identical candidate and integration trees, parents in base/head order and a green push check for the exact merge SHA. Record the second run ID and attempt.

## Actions stages

Use **Actions → Paper release → Run workflow** on main with the same inputs throughout. Set `version` without v, `pr` to the release PR number, `candidate` and `integration` to their full SHAs, and `pr_run` and `main_run` to the respective `ID/attempt` strings. Review the job logs, summary and environment approval on each dispatch. A skipped job does not establish success.

1. `admit` is read-only. Rebuild, compare the candidate digest, query the merged PR and commit trees, verify executed CI steps for both exact runs and attempts, and check tag and registry state. Missing package metadata blocks admission.
2. `tag` repeats admission then creates or checks the lightweight tag at the accepted merge and creates or checks a GitHub draft with the changelog entry. Inspect the tag and draft before proceeding.
3. `publish` repeats admission and requires the draft. It claims a single attempt, publishes the admitted tarball with provenance via OIDC, polls npm and publishes the GitHub draft only after successful readback. Existing verified versions take the verification path without OIDC upload.

From the accepted checkout use `node scripts/release/release.mjs status <merge-sha>` for read-only npm verification. It compares version, latest, integrity, trusted publisher presence and the SLSA subject, repository, workflow, main ref, commit and invocation URL in registry metadata. Inspect the linked run and its publisher identity. For independent signature verification, install the exact public version into a fresh project and run `npm audit signatures`. Repeat the consumer tests against the registry install. Confirm the public GitHub Release and tag separately. Save URLs and results in the release issue.

## Recovery

- Keep the same inputs and source. Dispatch a **new** run after investigating. Write stages reject rerun attempts. Never move tags, overwrite different drafts or republish a version. An unreadable registry, including a 404, is unknown. Wait for propagation and repeat read-only verification.
- A partial tag/draft can resume at `tag`. A verified npm version with a missing finalization resumes at `publish`, which skips the upload. A mismatched digest, source or latest stops the run. Investigate with the owner. The workflow never repairs dist-tags automatically.
- A hidden `paper-publish:run/attempt` marker on the draft reserves the upload before OIDC. With the version absent and the marker present, no second upload is allowed. Inspect that job and registry state first. Only the owner may clear just that marker, after confirming the request was never accepted and no attempt is running. For uncertain outcomes retain the marker. A denied permission, ambiguous state or unexpected change remains blocked.

## Separate site deployments

`workers.yml` is dispatch-only on main. Choose one target. Leave `deploy` false for a credential-free rehearsal. A real deployment requires the qualified SHA, owner approval, built HTML and the selected environment. Provide `CLOUDFLARE_ACCOUNT_ID` and a scoped `CLOUDFLARE_API_TOKEN` there only. Confirm Workers Scripts edit and permission to attach the exact custom domain in the zudolab.dev zone, existing DNS ownership and absence of conflicting routes.

| Target | Environment | Worker               | Assets         | Public URL                               |
| ------ | ----------- | -------------------- | -------------- | ---------------------------------------- |
| docs   | paper-docs  | zudo-pgen-paper      | apps/docs/dist | https://zudo-pgen-paper.zudolab.dev      |
| demo   | paper-demo  | zudo-pgen-paper-demo | apps/demo/dist | https://zudo-pgen-paper-demo.zudolab.dev |

After `npm run build`, run `bash scripts/release/workers/rehearse.sh docs` or substitute `demo`. It installs the separately locked [Cloudflare CLI](https://developers.cloudflare.com/cf/projects/) in a temporary directory and checks the dry-run Worker identity and domain. Only the approved Actions job uses that prebuilt output with credentials. Verify the actual routes, locales, Playground, demo, assets and Worker version after deployment. Record each URL and deployment independently of npm. A JSON-only build is rehearsal-only.
