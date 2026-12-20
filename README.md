# OpenVouch

**Trust every context. Continue every task.**

A tension-free local AI workspace and governed context proxy.

OpenVouch is a local-first AI workspace and MCP service for client-scoped project memory, versioned task handoffs and transparent, user-controlled data sharing.

**Locked product source:** [OpenVouch Locked Master Specification v1.0](docs/LOCKED_MASTER_SPEC_V1.md) (20 December 2026). This specification controls product, UX, architecture, roadmap and release decisions.

## Foundational promises

- **Your AI, your choice:** use on-device Ollama / LM Studio or user-configured external providers.
- **Your data, your rules:** per-category Allow, Ask me, Redact and Block controls, enforced locally before data leaves the machine.
- **Your work, everywhere:** save structured, user-confirmed handoff packets and resume work in another supported assistant.

## v0.1 product shape

- Local workspace UI at `127.0.0.1:3141`, launched through `npx openvouch`.
- Calm two-pane chat layout; the Payload & Policy Inspector is collapsed by default.
- Three-tier Just-In-Time privacy UX: Ambient, Auto-Handled Toast and Focused JIT Gate.
- One local SQLite database, isolated projects, FTS5 Vouch Memory and versioned Handoff Packets with separate leases.
- Six MCP stdio tools: `vouch_list_scopes`, `vouch_recall`, `vouch_save`, `vouch_checkpoint`, `vouch_resume`, `vouch_flag_status`.
- Hash-chained Activity Ledger and one-page Vouch Report with scoped, truthful claims.

## Non-negotiable security boundary

Every outbound request must pass through `dispatchThroughPolicyEngine(request)`. No UI, chat route, file analyser or MCP tool may call a local or cloud model directly. The policy engine inspects the complete assembled payload (prompt, extracted attachment text, retrieved project memories and checkpoint context), evaluates local/cloud policy, handles JIT decisions, applies transformations, records an audit event and only then invokes a provider adapter.

OpenVouch governs only traffic routed through its workspace and connected MCP tools. Directly pasting prompts or files into external AI applications bypasses OpenVouch. Provider policies apply after approved data is sent to an external cloud model. OpenVouch is not a universal DLP firewall or compliance certification.

## Delivery plan

1. **PR 1 — Core Policy Engine, SQLite Schema & Proof Tests**
2. **PR 2 — Calm 2-Pane Chat UI & 3-Tier JIT Notification Engine**
3. **PR 3 — Projects, File Ingestion & Continuity UI**
4. **PR 4 — MCP Bridge, Activity Ledger & 1-Page Vouch Report**

See the [locked specification](docs/LOCKED_MASTER_SPEC_V1.md) for the exact scope, policy matrix, schemas, seven release gates and Wave 0 validation plan.

## Current implementation status

The repository contains an early MCP/local SQLite proof of concept. The full localhost workspace, central outbound chokepoint, complete PII/injection scanners, FTS5 schema, hash-chained ledger and three-tier JIT engine are not yet proven complete. Do not use real confidential client data until the seven v0.1 release gates pass.

## Product validation

Beachhead hypothesis: boutique cybersecurity/GRC consultancies (3–20 practitioners) and fractional CISOs managing 5–20 active client engagements across two or more AI assistants weekly. Pre-PMF. Interviews, concierge workflows and paid design pilots are validation tasks, not completed evidence.

## License

Apache-2.0 (target for the locked open-source release; confirm repository license files are aligned before release).
