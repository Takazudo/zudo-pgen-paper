---
name: l-make-release
description: Prepare and verify a Paper release PR, coordinate owner-approved GitHub Actions stages and read back the npm release.
user-invocable: true
disable-model-invocation: true
argument-description: "Stable version or patch, minor, major"
---

# Release Paper

Read [RELEASE.md](../../../RELEASE.md) in full, including the owner gates and recovery procedure. Scope is one public package, `@takazudo/zudo-pgen-paper`. Sites have their own workflow and authorization.

1. Confirm authorization, P09 evidence, current main and clean checkout. Inspect open release PRs, Actions and registry state before starting or resuming. Record any uncertainty.
2. Choose a version under CONTRACT.md. Prepare truthful release notes outside the repo. Use the runbook's `prepare`, pack and consumer checks. Keep the release PR to one reviewed commit. Record the base, candidate, integrity, exact check IDs and attempts.
3. Follow normal review and merge gates. Stop for a changed base or tree. Obtain the accepted merge SHA and executed main checks. Keep owner-controlled settings and approvals with the owner.
4. On authorization, use `release-actions.yml` on main in order, first `admit`, then `tag`, then after draft review `publish` with the reviewed numeric release ID. Never replay a reserved upload. Use `verify` for readback and `recover` for finalization only. On withdrawal, cancel pending runs per RELEASE.md. Check actual job conclusions. Never push a tag, deploy, write to npm or provision credentials from a session. Never work around a refusal.
5. Verify the registry and GitHub Release independently. For an interruption follow Recovery before dispatching again. Report URLs, SHA and run evidence, integrity, latest, publisher, provenance and any pending step. A rehearsal or handoff remains pending.
