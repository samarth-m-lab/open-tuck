# Architecture & Product Decision Log

Append dated decisions. The locked master specification is authoritative; do not silently change it.

## D-001 — Locked Master Specification v1.0
**Date:** 2026-12-20  
**Status:** Locked  
**Decision:** Adopt `docs/LOCKED_MASTER_SPEC_V1.md` as the source of truth for product positioning, UX, policy matrix, architecture, roadmap and v0.1 release gates.  
**Reason:** The founder explicitly locked the nine-page master specification.  
**Consequence:** Earlier generic UI-first proposal and any conflicting draft planning docs are superseded. Changes require explicit founder direction and a dated decision-log entry.

## D-002 — One outbound policy chokepoint
**Date:** 2026-12-20  
**Status:** Locked  
**Decision:** Every outbound model request must pass through `dispatchThroughPolicyEngine(request)`.  
**Reason:** The complete assembled payload must be inspected and policy/JIT decisions applied before any provider adapter is invoked.  
**Consequence:** No direct provider calls from UI, chat, file analysis or MCP tools; scanner errors fail closed.

## D-003 — Calm three-tier JIT UX
**Date:** 2026-12-20  
**Status:** Locked  
**Decision:** Default to ambient reassurance; use auto-handled toasts for approved automatic redaction; interrupt only for Ask me, Block or first-time cloud destination approval.  
**Reason:** Balance privacy and low interaction friction.  
**Consequence:** Inspector is collapsed by default; focused gate shows What · Where · How, exact outgoing payload inspection and remembered project+destination choice.

## D-004 — Four ordered implementation PRs
**Date:** 2026-12-20  
**Status:** Locked  
**Decision:** PR1 Core Policy Engine/SQLite/Proof Tests; PR2 Calm Chat UI/JIT; PR3 Projects/File Ingestion/Continuity UI; PR4 MCP Bridge/Activity Ledger/Vouch Report.  
**Reason:** Deliver and verify the core local wedge in dependency order.  
**Consequence:** No skipping ahead to mobile, broad integrations or team governance.

## D-005 — Pre-PMF and truthful claims
**Date:** 2026-12-20  
**Status:** Locked  
**Decision:** Beachhead, pricing and differentiation remain hypotheses pending discovery and paid pilots.  
**Reason:** The specification contains a validation plan, not completed customer evidence.  
**Consequence:** No PMF, universal DLP, compliance certification or first-ever claims.
