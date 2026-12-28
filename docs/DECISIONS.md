# Architecture & Product Decision Log

Append decisions with date, context, alternatives, outcome and consequences. Supersede rather than silently rewrite material decisions.

## D-001: Continuity wedge before platform breadth
**Date:** 2026-12-20  
**Status:** Baseline  
**Decision:** Build around client-scoped work continuity: inspectable memory plus versioned handoff packets, narrow policy checks and scoped evidence.  
**Reason:** This is the single job described in the PMF brief and provides a testable end-to-end workflow.  
**Consequence:** Generic model routing, broad connectors and advanced governance are deferred.

## D-002: MCP is a connected-tool boundary, not a universal gateway
**Date:** 2026-12-20  
**Status:** Baseline  
**Decision:** Product and marketing language must state that Open Tuck governs and logs data accessed or written through connected Open Tuck tools.  
**Reason:** The host application mediates tool invocation; other prompts, uploads and integrations can bypass Open Tuck.  
**Consequence:** No universal DLP or total AI visibility claims.

## D-003: Task packet and lease are separate
**Date:** 2026-12-20  
**Status:** Baseline  
**Decision:** Handoff packet versions store work content; lease state stores concurrency control independently.  
**Reason:** A lock/lease is transactional state, not part of the work snapshot.  
**Consequence:** Checkpoint uses immutable versions and stale-write rejection.

## D-004: Pre-PMF is the current status
**Date:** 2026-12-20  
**Status:** Baseline  
**Decision:** Treat customer segment, wedge and pricing as hypotheses until interviews, observed use, paid pilots and retention evidence exist.  
**Reason:** No such validation evidence is present in the supplied brief.  
**Consequence:** Do not market product-market fit or defensibility as established.

## D-005: Product renamed to Open Tuck
**Date:** 2026-12-21  
**Status:** Current  
**Decision:** The product name is Open Tuck. Product pillars are named Tuck Memory, Tuck Continuity and Tuck Shield.  
**Reason:** The original name/domain option was unavailable; the user secured OpenTuck.com and selected Open Tuck as the product name.  
**Consequence:** Product-facing documentation and the GitHub repository use Open Tuck / open-tuck. This naming decision does not change the locked architecture, security boundary, MCP tools or MVP scope.

## D-006: CLI package identity
**Date:** 2026-12-21  
**Status:** Proposed; publication pending  
**Decision:** Use `opentuck` as the intended npm package name and `npx opentuck` as the intended installation command.  
**Reason:** A concise package identity aligned with the product brand.  
**Consequence:** Verify npm name eligibility and account ownership before publishing. The command must be labelled planned until a package is actually published.

## D-007: Local-first SQLite/FTS5 is the v0.1 persistence baseline
**Date:** 2026-12-21  
**Status:** Locked by Master Specification v1.0  
**Decision:** v0.1 uses one local SQLite database with FTS5, a localhost workspace at `127.0.0.1:3141` and MCP stdio.  
**Reason:** The locked Master Specification v1.0 explicitly freezes this local architecture.  
**Consequence:** Earlier exploratory PostgreSQL/pgvector/Supabase suggestions are not v0.1 architecture. Reconsider only through a versioned product/architecture decision.

## D-008: Preserve locked MCP tool identifiers (Superseded by D-010)
**Date:** 2026-12-21  
**Status:** Superseded by D-010  
**Decision:** Original v0.1 tool identifiers used the legacy prefix prior to the Tuck rename.  
**Reason:** Originally preserved for backwards compatibility while renaming the product.  
**Consequence:** Replaced by D-010 on 2026-12-28.

## D-010: Rename MCP tool identifiers to `tuck_*`
**Date:** 2026-12-28  
**Status:** Active (breaking change accepted by founder)  
**Decision:** The six locked MCP tool identifiers are now `tuck_list_scopes`, `tuck_recall`, `tuck_save`, `tuck_checkpoint`, `tuck_resume`, and `tuck_flag_status`. Report wording uses **Tuck Report** (alongside **Evidence Report** in the UI).  
**Reason:** Align all user-facing and tool identifiers with the Open Tuck name.  
**Consequence:** Breaking change for any existing MCP host prompts or configs expecting the old prefix. Legacy database path detection (`~/.openvouch/vouch.db` inside `resolveLegacyDbPath()` in `src/store.ts`) remains unchanged solely to avoid silently losing pre-release local databases.

## D-009: Maker–Checker is a future proposal, not v0.1 scope
**Date:** 2026-12-21  
**Status:** Proposed  
**Decision:** Multi-model Maker–Checker collaboration is a candidate post-v0.1 direction.  
**Reason:** It may extend governed task continuity, but has not been validated and is not part of the frozen v0.1 architecture.  
**Consequence:** Preserve it in a separate proposal. It cannot change the v0.1 six tools, local-first runtime or single policy chokepoint without a new decision.
