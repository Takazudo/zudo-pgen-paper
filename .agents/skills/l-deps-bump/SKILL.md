---
name: l-deps-bump
description: Combine npm advisory review and dependency updates across Paper locks.
disable-model-invocation: true
---

Follow [dependency procedure](../../../scripts/agent-workflows/dependencies.md) in composite mode. Run node scripts/agent-workflows/resolve-bumps.mjs --composite with all arguments once. Never separately invoke the first-party resolver. Apply the combined reviewed plan manually only with explicit authorization. Dry-run stops at reporting.
