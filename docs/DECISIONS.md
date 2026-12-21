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
**Reason:** The OpenVouch domain was unavailable; the user secured OpenTuck.com and selected Open Tuck as the product name.  
**Consequence:** Product-facing documentation and the GitHub repository use Open Tuck / open-tuck. This naming decision does not change the locked architecture, security boundary, MCP tools or MVP scope.

## D-006 — CLI package identity
**Date:** 2026-12-21  
**Status:** Proposed; publication pending  
**Decision:** Use `opentuck` as the intended npm package name and `npx opentuck` as the intended installation command.  
**Reason:** A concise package identity aligned with the product brand.  
**Consequence:** Verify npm name eligibility and account ownership before publishing. The command must be labelled planned until a package is actually published.
