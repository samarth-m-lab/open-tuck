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

## Initial source-code audit (read-only; 2026-12-21)

Inspected `src/index.ts`, `src/server.ts`, `src/store.ts`, `src/policy.ts`, `src/ui.ts` and `package.json` on `main`. This is a first-pass source inspection, not a complete security audit.

### Confirmed observations
- MCP is currently stdio-only and the six locked tool names are present in `src/index.ts`.
- The local HTTP server explicitly rejects non-loopback bind hosts. This is an important Local-Only safety boundary and must not be weakened to expose it publicly.
- The local UI/API has no user authentication. That is currently bounded by loopback binding; it must not be exposed as a remote service in its current form.
- The UI dispatch route calls `dispatchThroughPolicyEngine`; the policy module contains the named single provider dispatch function. A complete call-graph/bypass audit remains required.
- Scope access currently uses configured local scopes; there is no remote principal-to-membership authorisation model yet.
- MCP checkpoint input includes a caller-supplied `owner_id`. Remote Mode must derive ownership/identity from the verified principal, not trust this field as authority.
- `package.json` currently depends on `better-sqlite3@^11.10.0`; the reported Node 26 compatibility issue needs a reproducible matrix and a deliberate supported-runtime decision.
- The visible local dispatch implementation currently uses an echo provider by default; real provider adapters remain a separate implementation item.
- File ingestion is not yet present in the inspected server path.

### Implications for PR A
- Preserve the loopback-only guard for Local-Only Mode.
- Introduce remote authentication/authorisation at a separate transport boundary; do not simply change the existing server bind host.
- Resolve trusted user identity and permitted project scopes server-side; caller-supplied scope/owner fields must not grant authority.
- Keep transport handlers thin and route operations through shared application services.
- Map every provider call site and test that only the policy engine can invoke providers.
- Treat StorageAdapter as a narrow, evidence-driven seam; do not perform a broad rewrite or force unsupported backend parity.

### Verification status
- Source files were fetched from GitHub `main` for inspection.
- No local build, test suite, static analysis or adversarial test was run during this source review.



## Compatibility research update (2026-12-21)

OpenAI's current official custom MCP connection guidance states that custom MCP servers can be connected in ChatGPT on the web, but not in the ChatGPT mobile app. Therefore the first phone experience must be the Open Tuck responsive web workspace in a mobile browser. Do not promise direct ChatGPT mobile-app MCP integration until official support changes and is tested. This does not block mobile browser access to Open Tuck itself.

Sources:
- https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- https://developers.openai.com/api/docs/guides/custom-mcp-server

The MCP authorization spec requires bearer tokens on every HTTP request, forbids tokens in query strings, and requires resource/audience validation; implement standards-compliant protected-resource discovery and token validation rather than a custom header-only shortcut.
- https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization


## PR A implementation checkpoint (2026-12-21)

**Implementation PR:** https://github.com/samarth-m-lab/open-tuck/pull/9  
**Branch:** `feat/pr-a-principal-scope-authorization`  
**Base:** `feat/dual-mode-core-adr-d010` (stacked on draft architecture PR #8)  
**Latest commit at checkpoint:** `4446ec162ee4b3adfc75e7ded50ad4eae48d5acd`

### Changes made
- Added `src/authz.ts`: Principal type, 401/403 errors, local-process principal constructor, principal shape validation and explicit scope authorization.
- Updated `src/server.ts`: all scoped UI/API operations resolve a trusted principal and check the requested scope against that principal's grants. `/api/scopes` returns only scopes granted to that principal.
- Kept the server's loopback-only bind guard unchanged. The default principal is derived inside the local process and is safe only under that boundary.
- Added `test/authz.test.ts` and expanded `test/server.test.ts` to cover missing identity and per-principal scope denial across all scoped API endpoints.

### Security limits / not implemented
- No remote authentication, OAuth, remote MCP transport, hosted DB, or public endpoint is implemented.
- A future remote principal resolver must validate credentials, token issuer/audience/expiry and server-side project membership. Never construct a Principal from request body/query values.
- The local UI checkpoint's `owner_id` remains a lease/client label, not a user identity. Remote transport must derive lease ownership from authenticated client context.
- This PR does not alter MCP tool names or provider dispatch logic.

### CI
- GitHub Actions runs 45 and 46 were observed queued/in progress during this checkpoint. Final result not yet verified.
- Vercel preview checks reported success for intermediate commits; these are not a substitute for TypeScript build and test results.
- No local build/test was run in this environment.

### Next action
Wait for latest GitHub Actions run on the PR head. Fetch job logs if it fails, fix issues, rerun, then review the complete diff and adversarial route coverage. Do not merge either PR without founder approval.

## Latest checkpoint update

- Latest PR A branch commit before this note: `b26b810714e3545037baf6193a376cbac0ef7417`.
- PR #9 is open as a draft, based on the ADR branch for a stacked review: https://github.com/samarth-m-lab/open-tuck/pull/9
- PR #8 remains a separate draft architecture/documentation PR: https://github.com/samarth-m-lab/open-tuck/pull/8
- GitHub Actions CI run 50 was queued for the current PR A head at the time of inspection. Previous build/test runs 45 and 46 passed on their respective commits, but they do not substitute for run 50 on the current head.
- Latest Vercel check for the primary Open Tuck preview was successful; the second preview was still pending at last inspection.
- PR A is reviewable and mergeable according to GitHub metadata, but remains draft and unmerged.

