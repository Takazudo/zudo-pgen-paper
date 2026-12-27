# Paper dependency review

Use .nvmrc and bundled npm. Both locks use npm. No pnpm policy applies here. Never use npm install inside a pnpm workspace. Treat unsupported managers, missing locks and incomplete inventory as blockers.

Composite mode inventories once, takes npm audit --json per lock and includes one l-zudo-bump plan. Stop on failed registry, auth or parse results. Compare advisory IDs, affected paths and published fixes with npm outdated --json per root and npm view for compatible third-party patches and minors. Avoid unrelated majors, forced fixes, blanket overrides, policy relaxation and advisory suppression. Preserve scoped exceptions. Combine changes by lock root before approval.

For either mode inspect published release notes and npm diff between exact versions, user impact, peers and optional ranges separately. Review templates, catalogs, overrides, ZUDO_DEPS_PINS.md if present, generated and vendored resources even with no manifest change. Keep Paper workspace pins for release preparation. Check zfb co-versions and QuickJS pairs. Record stale tags and seek a decision before graduation. Dry-run permits read-only reporting only, including no install, copy, pins, locks or commits.

After explicit approval apply one reconciled edit per root (standalone --apply --reviewed=<digest> checks the fresh plan against the approved digest before writing). Adapt affected consumers and co-version pins. Run npm install and npm ci at each affected lock, review lock deltas and run AGENTS.md gates for the workspace and the authorized local rehearsal checks for Workers tooling. Repeat npm audit --json at the same roots after composite updates. Compare before and after, recording versions, rationale, tests, unresolved advisories and errors. No release is implied.
