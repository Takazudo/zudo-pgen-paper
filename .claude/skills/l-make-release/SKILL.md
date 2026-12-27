---
name: l-make-release
description: Prepare a reviewed Paper candidate from main, follow automatic CI and OIDC publication after normal merge, and verify the release.
user-invocable: true
disable-model-invocation: true
argument-description: "Stable version or patch, minor, major"
---

# Release Paper

Read [RELEASE.md](../../../RELEASE.md) in full. Scope is one public package, `@takazudo/zudo-pgen-paper`. For an authorized ordinary release, proceed through the following steps without asking the owner to confirm again. Site deployment, initial npm registration and exceptional recovery are separate.

1. Start on clean, current main. Fetch remote refs. Inspect open candidates, workflow runs, the live registry, existing tags, reservations and release records. Check the provider prerequisites and availability of an independent agent review. Hold on ambiguity or a pending attempt. Preserve all prior reservations.
2. Compare integrated commits and diffs since the last verified published tag with the public API and CONTRACT.md. Choose the stable version. Write external notes for actual changes, compatibility, migration and limitations. On a fresh `release/X.Y.Z` branch from frozen main, use the runbook's `prepare` to prepend the CHANGELOG entry, update pins and generate the receipt. Run the full checks, release tests and offline consumer pack verification.
3. Commit only the six release files in **one** commit. Open the draft PR and record base, candidate head and tree, digest and first-attempt PR CI. Verify the executed job and all required steps. Have an independent agent review that exact candidate. Hold on missing, changed or disputed evidence.
4. The manager checks the actual independent review and qualification evidence. Retain it privately. Follow RELEASE.md to generate the canonical `receipt` from the clean candidate, first-attempt run and job IDs and review SHA-256. Post it once as the owner, then verify the comment ID, exact bytes and digest. GitHub binds the manager's decision to the candidate. A shared owner login cannot prove session independence. No second human account is required.
5. Keep main, the receipt and the release list frozen. The manager makes the normal owner-account merge with the exact head guard and the runbook's exact title and message binding the receipt ID and digest. **This merge starts publication.** Verify signature, parents, identical tree and main CI. Follow the automatic `release-actions.yml` push run. Check retained admission evidence against both CI runs and jobs, reservation, parallel witness and OIDC upload, audit and finalization. No routine dispatch, variable edits, environment confirmation or rerun.
6. Independently verify the npm bytes, fresh consumer, latest, publisher, signed provenance, original invocation, tag and GitHub Release. Record links, SHAs, checks, integrity, release ID and outstanding issues. On interruption follow Recovery and withdrawal in RELEASE.md. Never replay a consumed or uncertain version. Never push tags, write to npm, provision credentials or deploy from the session.
