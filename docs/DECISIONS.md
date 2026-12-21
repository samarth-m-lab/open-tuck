# Architecture & Product Decision Log

Append decisions with date, context, alternatives, outcome and consequences. Supersede rather than silently rewrite material decisions.

## D-001 — Continuity wedge before platform breadth
**Date:** 2026-12-20  
**Status:** Baseline  
**Decision:** Build around client-scoped work continuity: inspectable memory plus versioned handoff packets, narrow policy checks and scoped evidence.  
**Reason:** This is the single job described in the PMF brief and provides a testable end-to-end workflow.  
**Consequence:** Generic model routing, broad connectors and advanced governance are deferred.

## D-002 — MCP is a connected-tool boundary, not a universal gateway
**Date:** 2026-12-20  
**Status:** Baseline  
**Decision:** Product and marketing language must state that Open Tuck governs and logs data accessed or written through connected Open Tuck tools.  
**Reason:** The host application mediates tool invocation; other prompts, uploads and integrations can bypass Open Tuck.  
**Consequence:** No universal DLP or total AI visibility claims.

## D-003 — Task packet and lease are separate
**Date:** 2026-12-20  
**Status:** Baseline  
**Decision:** Handoff packet versions store work content; lease state stores concurrency control independently.  
**Reason:** A lock/lease is transactional state, not part of the work snapshot.  
**Consequence:** Checkpoint uses immutable versions and stale-write rejection.

## D-004 — Pre-PMF is the current status
**Date:** 2026-12-20  
**Status:** Baseline  
**Decision:** Treat customer segment, wedge and pricing as hypotheses until interviews, observed use, paid pilots and retention evidence exist.  
**Reason:** No such validation evidence is present in the supplied brief.  
**Consequence:** Do not market product-market fit or defensibility as established.

## D-005 — Product renamed to Open Tuck
**Date:** 2026-12-21  
**Status:** Current  
**Decision:** The product name is Open Tuck. Product pillars are named Tuck Memory, Tuck Continuity and Tuck Shield.  
**Reason:** The original name/domain option was unavailable; the user secured OpenTuck.com and selected Open Tuck as the product name.  
**Consequence:** Product-facing documentation and the GitHub repository use Open Tuck / open-tuck. This naming decision does not change the locked architecture, security boundary, MCP tools or MVP scope.

## D-006 — CLI package identity
**Date:** 2026-12-21  
**Status:** Proposed; publication pending  
**Decision:** Use `opentuck` as the intended npm package name and `npx opentuck` as the intended installation command.  
**Reason:** A concise package identity aligned with the product brand.  
**Consequence:** Verify npm name eligibility and account ownership before publishing. The command must be labelled planned until a package is actually published.

## D-007 — Local-first SQLite/FTS5 is the v0.1 persistence baseline
**Date:** 2026-12-21  
**Status:** Locked by Master Specification v1.0  
**Decision:** v0.1 uses one local SQLite database with FTS5, a localhost workspace at `127.0.0.1:3141` and MCP stdio.  
**Reason:** The locked Master Specification v1.0 explicitly freezes this local architecture.  
**Consequence:** Earlier exploratory PostgreSQL/pgvector/Supabase suggestions are not v0.1 architecture. Reconsider only through a versioned product/architecture decision.

## D-008 — Preserve locked MCP tool identifiers
**Date:** 2026-12-21  
**Status:** Locked by Master Specification v1.0  
**Decision:** v0.1 tool identifiers remain `vouch_list_scopes`, `vouch_recall`, `vouch_save`, `vouch_checkpoint`, `vouch_resume` and `vouch_flag_status`.  
**Reason:** The technical tool surface is part of the locked API contract; product renaming does not silently change API identifiers.  
**Consequence:** Any future API rename requires an explicit compatibility/versioning decision.

## D-009 — Maker–Checker is a future proposal, not v0.1 scope
**Date:** 2026-12-21  
**Status:** Proposed  
**Decision:** Multi-model Maker–Checker collaboration is a candidate post-v0.1 direction.  
**Reason:** It may extend governed task continuity, but has not been validated and is not part of the frozen v0.1 architecture.  
**Consequence:** Preserve it in a separate proposal. It cannot change the v0.1 six tools, local-first runtime or single policy chokepoint without a new decision.

## D-010 — Dual-Mode Core; Remote Mode first
**Date:** 2026-12-21  
**Status:** Accepted in principle; implementation details gated  
**Decision:** Adopt a Dual-Mode Core. Prioritise Remote Mode for browser/mobile and remote MCP access while preserving Local-Only Mode (SQLite + FTS5, localhost UI, MCP stdio) as a first-class mode.  
**Reason:** The founder's immediate product requirement is cross-device and cross-model continuity, including the ability for another available, authorised model to resume a checkpoint when a provider/account is quota-limited or unavailable.  
**Consequences:** Remote Mode requires explicit hosted-mode disclosure, authentication, server-derived project authorisation, tenant isolation, transport security, rate limiting, token lifecycle controls and proof that every model-bound request still passes through `dispatchThroughPolicyEngine(request)`. The six locked MCP tool IDs, immutable handoff packets, separate leases, fail-closed policy and audit invariants remain. This does not authorise autonomous model routing, silent provider failover, hidden session cloning, or a mandatory cloud dependency for Local-Only Mode. See [ADR D-010](ADR_D-010_DUAL_MODE_CORE.md). Hosting, database and OAuth-client compatibility details remain provisional pending evidence.

