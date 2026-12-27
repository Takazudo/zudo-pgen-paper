# Paper contributor instructions

Use this file once across clients. Use Linux, Node 26.15.0 (.nvmrc) and bundled npm. Run npm ci at the workspace root (packages/paper and apps/{docs,demo}). scripts/release/workers is a separate npm lock, installed in isolation by its rehearsal script. Keep fixtures, generated assets and credentials out of changes.

Inspect live refs, active PRs and delivery attempts before work. Preserve local edits and other owners' work. Target develop for features, fixes and main sync after cutover. Until develop exists use main. Only reviewed integration of a frozen round, release candidates and explicitly authorized corrections target main after cutover. Require current up-to-date GitHub Actions check and independent review of the exact head. Use normal two-parent merges for integration, release and sync. Never bypass protections.

Follow [CONTRACT.md](CONTRACT.md) for compatibility, guest isolation and portable APIs. Only packages/paper ships to npm. Check both apps, both guide languages and examples per [docs instructions](apps/docs/README.md) for consumer changes. Keep project instructions and tooling outside public content and package files.

Before pushing run npm run check (format, build, types, tests and offline pack), node --test scripts/release/*.test.mjs, node scripts/agent-workflows/check.mjs, node --test scripts/agent-workflows/contract.test.mjs and git diff --check. Inspect the full diff and untracked files.

## Local skills

Read .agents/skills/<name>/SKILL.md directly if discovery is unavailable. Codex and Grok Build use those files. Claude and Grok wrappers forward all arguments. Regenerate them with node scripts/agent-workflows/check.mjs --write. Explicit invocation is required for mutations.

- l-release (legacy l-make-release) prepares a reviewed round or stable version.
- l-release-audit checks delivery scope and documentation read-only.
- l-release-recover reconciles an interrupted PR, run or version.
- l-zudo-bump plans first-party updates.
- l-deps-bump combines advisories and dependency planning.

[RELEASE.md](RELEASE.md) governs all authorization, one-shot evidence, withdrawal and exceptions. A qualified owner merge triggers automatic npm publication. Observe the original run only. Never publish, create tags, edit settings or deploy from a development session. Workers require separate authorization. Do not disclose private evidence.
