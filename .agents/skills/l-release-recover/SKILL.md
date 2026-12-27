---
name: l-release-recover
description: Reconcile an interrupted Paper PR, run or version.
disable-model-invocation: true
---

Read [RELEASE.md](../../../RELEASE.md), especially Recovery and withdrawal. Resolve the supplied PR, run or version to a unique original round. Rebuild its ledger from remote refs, frozen SHAs, review, receipt, runs and attempts, reservation, draft ID, registry bytes, provenance, latest and site deployment records. Preserve original target, version, permissions and completed steps. Stop on ambiguity, withdrawal, access gaps or mismatch.

For candidate evidence use the read-only round reconciliation in l-release. Resume only incomplete authorized steps of l-release. Re-query unknown registry state once then park if uncertain. Never move tags, replace drafts, republish or replay a consumed version. Observe an active original run. Release attempts including qualifying CI have zero retries. Retry transient ordinary development checks at most once at unchanged base and head. Source repairs require new checks and reviewed PR, corrective PR after merge. For confirmed publication use the manual's verification path and leave missing finalization to owner-authorized recovery. Respect changed-main restrictions and the 0.1.0 hold. If only sync failed, retry only the sync PR. Record each disposition separately.
