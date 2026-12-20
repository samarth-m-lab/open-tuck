# OpenVouch Locked Master Specification v1.0

**Status:** Locked Pre-PMF Specification  
**Date:** 20 December 2026  
**Beachhead:** Boutique GRC consultancies and fractional CISOs  
**Authority:** This document records the controlling decisions from the nine-page *OpenVouch Locked Master Specification v1.0*. The supplied PDF remains the complete reference.

> **Trust every context. Continue every task.**  
> A tension-free local AI workspace and governed context proxy.

## 1. Locked positioning

OpenVouch is a local-first AI workspace and MCP service that gives supported AI assistants controlled access to client-scoped project memory and versioned task handoffs. It combines persistent work continuity with transparent, user-controlled data sharing.

Foundational promises:
- **Your AI, your choice:** On-device local models (Ollama, LM Studio) or user-configured cloud providers (Claude, ChatGPT, Gemini/Antigravity, Cursor).
- **Your data, your rules:** Per-category Allow, Ask me, Redact and Block controls enforced locally before data leaves the machine.
- **Your work, everywhere:** User-confirmed structured handoff packets that can be resumed in another supported assistant.

## 2. Non-negotiable product boundaries

- OpenVouch governs only traffic routed through its workspace and connected MCP tools. Direct prompts/files pasted into external apps bypass it.
- External provider retention and training policies apply after permitted data is sent.
- Continuity uses explicit checkpoints; it does not clone hidden provider sessions or promise universal rate-limit detection.
- Trust Centre reports summarise recorded events; they are not SOC 2, ISO 27001, GDPR or DPDP certifications.
- No “first-ever” claims. Differentiate through client-engagement continuity, calm JIT privacy UX and verifiable evidence.

## 3. Beachhead

Boutique cybersecurity/GRC consultancies (3–20 practitioners) and fractional CISOs managing 5–20 active client engagements across two or more AI assistants weekly. The core job is resuming a client engagement in another AI tool without reconstructing state or mixing client context. This remains a hypothesis until validated.

## 4. Locked UX and JIT privacy

Default workspace: calm two-pane layout (left navigation + wide centre chat). The Payload & Policy Inspector is collapsed by default and opens on user inspection or a JIT gate.

Three notification tiers:
1. **Tier 1 — Ambient / Silent:** clean message or approved local processing; no interruption, quiet on-device reassurance.
2. **Tier 2 — Auto-Handled Toast:** approved automatic redaction (e.g. email/phone); mask and send, then show a non-blocking toast and Inspect affordance.
3. **Tier 3 — Focused JIT Gate:** Ask me, Block or first-time project-to-cloud switch; pause before Send and show a compact What · Where · How card with equal-weight decisions.

JIT card requirements:
- **What:** detected categories/values, detector confidence and exact outgoing-payload inspection.
- **Where:** named destination and whether data leaves the device; provider terms apply for cloud.
- **How:** transformation or decision (mask, ask, block, allow).
- Remember my choice is scoped to project + destination.
- User actions include Cancel, Mask & Send and Send Once where policy permits.

### Locked default policy matrix

| Data category | Detection basis | Local default | Cloud default |
|---|---|---:|---:|
| API keys & secrets | Pattern match + entropy | REDACT | BLOCK |
| Email address | Pattern match, high confidence | ALLOW | REDACT |
| Phone number | Pattern match, high confidence | ALLOW | REDACT |
| Personal names | Heuristic; review recommended | ALLOW | ASK |
| Financial / ID | Pattern match (PAN, card Luhn, account IDs) | ALLOW | ASK |
| Project documents | Attached files and scoped project memory | ALLOW | ALLOW |

Policies are configurable per data category, project and destination type (on-device local vs external cloud).

## 5. Locked architecture and modules

Six north-star modules:
1. Vouch Memory
2. Vouch Shield
3. Vouch Continuity
4. Vouch Skills
5. Vouch Governance
6. Vouch Trust Centre

### Wave sequence

- **Wave 0 — Discovery (Days 1–30):** 15–20 ICP interviews, five concierge handoff workflows and 3–5 paid design pilots before heavy cloud infrastructure.
- **Wave 1 — Core Local Wedge (v0.1):** `npx openvouch` local workspace at `127.0.0.1:3141`, six-tool MCP stdio server, one local SQLite DB, isolated projects, FTS5 Vouch Memory, versioned Handoff Packets with separate leases, 3-Tier JIT Vouch Shield, hash-chained Activity and one-page Vouch Report.
- **Wave 2 — Team & Governance:** Tauri v2 packaging, multi-user ABAC, retention/legal holds, isolated envelope-encrypted tokenisation vaults, external WORM hash-chain anchoring and shareable Trust Centre links.
- **Wave 3 — Ecosystem (deferred):** signed Vouch Skills aligned to MCP Skills and mobile companion apps after core retention is proven.

## 6. Frozen v0.1 engineering architecture

**Mandatory chokepoint:** No UI component, chat route, file analyser or MCP tool may call Ollama or a cloud provider directly. Every outbound request must pass through `dispatchThroughPolicyEngine(request)`.

The chokepoint must:
1. Assemble the complete payload: prompt + extracted attachment text + retrieved project memories + checkpoint context.
2. Scan secrets, PII and prompt injection.
3. Resolve policy by project scope and model destination type.
4. Trigger JIT before dispatch for Ask, Block or first-time cloud approval.
5. Apply the approved transformation/decision.
6. Append the hash-chained audit record without storing raw blocked secrets.
7. Invoke the provider adapter only after policy passes.

Scanner errors fail closed. No bypass route is permitted.

### Six MCP tools (v0.1)

| Tool | Contract |
|---|---|
| `vouch_list_scopes` | List only scopes available to the active session. |
| `vouch_recall` | FTS5 recall within one explicit `scope_id`; scan retrieved output. |
| `vouch_save` | Run secret, PII and injection checks; return saved, sanitized, quarantined or blocked. |
| `vouch_checkpoint` | Save monotonic versioned Handoff Packet; separate transactional lease; stale lease returns 409. |
| `vouch_resume` | Load latest verified packet plus scoped context for a fresh provider. |
| `vouch_flag_status` | Report whether a prior write was approved, sanitized, quarantined or blocked. |

Destructive scope deletion is restricted to authenticated UI/CLI and is never an agent-callable MCP tool in v0.1.

## 7. Ordered four-PR implementation plan

1. **PR 1 — Core Policy Engine, SQLite Schema & Proof Tests:** SQLite + FTS5 + SHA-256 hash chain; continuity packet + separate lease; pluggable secret/PII/injection scanners; tests for zero-bypass blocking, scope isolation, 409 stale-lease rejection, fail-closed behaviour and tamper detection.
2. **PR 2 — Calm 2-Pane Chat UI & 3-Tier JIT Notification Engine:** localhost UI, Local vs External Cloud badges, collapsed Inspector drawer, What · Where · How card and persisted Remember my choice rules.
3. **PR 3 — Projects, File Ingestion & Continuity UI:** isolated project creation; plain text, code, PDF and DOCX extraction/scanning through the same chokepoint; editable Memory list; one-click checkpoint/resume.
4. **PR 4 — MCP Bridge, Activity Ledger & 1-Page Vouch Report:** six MCP stdio tools on shared SQLite engine, hash-chain verifier UI and honest report export.

## 8. Seven mandatory v0.1 release gates

1. **Zero-bypass proof:** mock cloud requests show redacted emails arrive masked and blocked API keys produce zero outbound calls.
2. **True Ask-me interception:** pause before dispatch, show exact diff and send only after explicit user action.
3. **Full payload inspection:** attached files and recalled memories receive the same checks as typed prompts.
4. **Hard project isolation:** Project A returns zero rows from Project B.
5. **Explicit cloud warning:** local-to-cloud switch visibly updates status and re-evaluates rules.
6. **Verified continuity:** second-model resume restores structured state; stale leases fail with 409 Conflict.
7. **Honest hash-chained ledger:** every routed operation is recorded without raw blocked secrets.

## 9. Wave 0 validation and pricing hypotheses

30-day validation: 15–20 interviews (Days 1–7), five concierge workflows (Days 8–14), thin local MVP and release gates on sanitised engagements (Days 15–21), then 3–5 paid design pilots (Days 22–30). Pricing hypotheses only: open-source local $0 (Apache-2.0), Solo/Pro $19–29/month, Team $39–59/seat/month, firm pilot $150–300/month with onboarding. Do not forecast unit economics until costs are measured.

## 10. Security and regulatory alignment

The master specification calls for alignment with OWASP Top 10 for LLM Applications (2026), OWASP MCP Top 10 and the stated MCP protocol compatibility targets. DPDP timelines and external compliance claims must be verified before being used in product/legal copy. Trust Centre metrics must be precisely scoped to recorded events (for example, “0 detected cross-scope reads (recorded events, 30-day window)”), never broad claims of zero possible leaks.

## Change control

This specification is locked. Any proposed deviation requires an explicit user decision and a dated decision-log entry. Implementation details may be refined only where they preserve the locked product, UX, architecture, sequence and release gates.
