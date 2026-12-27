---
name: l-make-release
description: Prepare a reviewed Paper candidate from main, follow automatic CI and OIDC publication after normal merge, and verify the release.
user-invocable: true
disable-model-invocation: true
argument-description: "Stable version or patch, minor, major"
---

# Release Paper

Read [RELEASE.md](../../../RELEASE.md) in full. Scope is one public package, `@takazudo/zudo-pgen-paper`. For an authorized ordinary release, proceed through the following steps without asking the owner to confirm again. Site deployment, initial npm registration and exceptional recovery are separate.

1. Start on clean, current main. Fetch remote refs. Inspect open candidates, workflow runs, the live registry, existing tags, reservations and release records. Check the provider prerequisites and availability of an independent reviewer. Hold on ambiguity or a pending attempt. Preserve all prior reservations.
2. Compare integrated commits and diffs since the last verified published tag with the public API and CONTRACT.md. Choose the stable version. Write external notes for actual changes, compatibility, migration and limitations. On a fresh `release/X.Y.Z` branch from frozen main, use the runbook's `prepare` to prepend the CHANGELOG entry, update pins and generate the receipt. Run the full checks, release tests and offline consumer pack verification.
3. Commit only the six release files in **one** commit. Open or update the draft PR and record the frozen base, candidate head and tree, digest, qualification evidence and first-attempt PR CI. Confirm the executed candidate step. Require a separate trusted reviewer’s GitHub approval for that exact head as specified in RELEASE.md. Shared-login comments cannot establish independent approval. Stop before merging if evidence is missing or stale.
4. Keep main and the release list frozen. Use the owner account's normal merge commit with an exact head guard once review and current checks pass. **This merge starts publication.** Verify parents, identical tree and main CI. Follow the resulting `release-actions.yml` push run through admission, reservation, parallel witness and OIDC upload, audit and finalization. Check actual job conclusions. No ordinary stage dispatch, variable edits, environment confirmation or rerun is needed.
5. Independently verify the npm bytes, fresh consumer, latest, publisher, signed provenance, original invocation, tag and GitHub Release. Record links, SHAs, checks, integrity, release ID and outstanding issues. On interruption follow Recovery and withdrawal in RELEASE.md. Never replay a consumed or uncertain version. Never push tags, write to npm, provision credentials or deploy from the session.
