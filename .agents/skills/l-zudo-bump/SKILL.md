---
name: l-zudo-bump
description: Plan or explicitly apply reviewed first-party npm dependency changes.
disable-model-invocation: true
---

Run node scripts/agent-workflows/resolve-bumps.mjs with all arguments (default all, exact package names, --json, --dry-run). Review [dependency procedure](../../../scripts/agent-workflows/dependencies.md). For explicit approval repeat the same filters with --apply --reviewed=<digest> using the reviewed plan digest. Dry-run forbids all writes.
