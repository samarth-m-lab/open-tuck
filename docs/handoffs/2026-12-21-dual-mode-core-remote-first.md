# Task Handoff — Dual-Mode Core / Remote Mode First

**Date:** 2026-12-21  
**Status:** Active — documentation/ADR stage  
**Branch:** `feat/dual-mode-core-adr-d010`  
**Base:** `main`

## Objective

Make Open Tuck usable from browser and phone, including supported remote MCP clients, without sacrificing a genuinely local-only mode. The product must also support explicit, verified cross-model task handoff and resume when one provider/account is unavailable or quota-limited.

## Founder-approved direction

Option C — Dual-Mode Core, Remote Mode first. Local-Only Mode remains first-class and independent.

## Source documents

- `docs/ADR_D-010_DUAL_MODE_CORE.md`
- `docs/ARCHITECTURE.md`
- `docs/PRODUCT_SPEC.md`
- `docs/DECISIONS.md`
- `docs/IMPLEMENTATION_PLAN_V0_1.md`
- `docs/FUTURE_MULTI_MODEL_COLLABORATION.md`
- Architecture gap report supplied 2026-12-21 (10 pages; reviewed in chat).

## Locked invariants

- Six MCP IDs unchanged: `vouch_list_scopes`, `vouch_recall`, `vouch_save`, `vouch_checkpoint`, `vouch_resume`, `vouch_flag_status`.
- All outbound model traffic through `dispatchThroughPolicyEngine(request)`.
- Full assembled payload scanned; fail-closed; hard BLOCK cannot be overridden.
- Scope isolation deny-by-default.
- Immutable handoff packet versions; separate transactional leases; stale conflict 409.
- Append-only hash-chained audit; no raw blocked secrets.
- Local-only mode remains usable without cloud dependencies.
- No autonomous provider routing, silent failover or hidden session cloning.

## Work completed

- Reviewed the 10-page Web & Mobile First Architecture & Implementation Gap Report.
- Inspected current `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/PRODUCT_SPEC.md` and `docs/IMPLEMENTATION_PLAN_V0_1.md`.
- Confirmed the docs currently freeze local SQLite/FTS5 + localhost + MCP stdio for v0.1 and defer hosted/mobile operation.
- Created branch `feat/dual-mode-core-adr-d010` from `main`.

## Not yet done

- No implementation files changed.
- No tests run in this work session.
- No PR created.
- No Supabase/hosting/OAuth implementation choice is final.
- Remote MCP compatibility has not been verified against live ChatGPT/Claude clients.

## Next steps

1. Add and review ADR D-010 and the cross-chat handoff protocol.
2. Update the current handoff index with exact commit/PR evidence.
3. Create a draft PR for architecture/documentation review only if the diff is complete and verified.
4. After ADR review, implement PR A: minimal service/storage seams and security foundations; inspect existing code before choosing abstractions.
5. Do not begin PR B remote MCP implementation until auth/transport compatibility and threat model are documented.

## Receiving-agent instructions

Read `docs/HANDOFF.md`, this file, then ADR D-010 and the locked architecture/product spec. Inspect the branch and actual diffs. Do not infer completion from this note. Preserve the six tools, single policy chokepoint and Local-Only Mode. Report uncertainties rather than silently deciding them.
