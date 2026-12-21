# OpenVouch Roadmap

**Authority:** [Locked Master Specification v1.0](LOCKED_MASTER_SPEC_V1.md)  
**Status:** Locked sequence; dates and delivery estimates are not commitments.

## Wave 0 — Discovery (Days 1–30)

- Days 1–7: 15–20 beachhead problem interviews.
- Days 8–14: five concierge handoff workflows; measure reconstruction time and packet usefulness.
- Days 15–21: thin local MVP on sanitised engagements; test all seven release gates.
- Days 22–30: 3–5 paid design pilots; validate repeated weekly use and willingness to pay.

Do not interpret compliments, free sign-ups or GitHub stars as product-market fit.

## Wave 1 — Core Local Wedge (v0.1)

Local workspace at `127.0.0.1:3141`, launched through `npx openvouch`; six-tool MCP stdio server; one local SQLite database; isolated Projects; FTS5 Vouch Memory; versioned Handoff Packets and separate leases; 3-Tier JIT Vouch Shield; hash-chained Activity and one-page Vouch Report.

### Ordered implementation PRs

1. **PR 1 — Core Policy Engine, SQLite Schema & Proof Tests:** SQLite + FTS5 + SHA-256 hash chain; packet/lease separation; pluggable secret, PII and injection scanners; zero-bypass, isolation, stale lease 409, fail-closed and tamper tests.
2. **PR 2 — Calm 2-Pane Chat UI & 3-Tier JIT Notification Engine:** localhost UI, Local/External Cloud indicators, collapsed Inspector, What · Where · How JIT card and persisted Remember my choice.
3. **PR 3 — Projects, File Ingestion & Continuity UI:** isolated project creation; text/code/PDF/DOCX extraction through the same chokepoint; editable Memory list; one-click checkpoint/resume.
4. **PR 4 — MCP Bridge, Activity Ledger & 1-Page Vouch Report:** six MCP tools on shared SQLite engine, hash-chain verifier and scoped report export.

## Wave 2 — Team & Governance

Tauri v2 native packaging, multi-user ABAC, retention/legal holds, isolated envelope-encrypted tokenisation vaults, external WORM hash-chain anchoring and shareable Trust Centre links.

## Wave 3 — Ecosystem (deferred)

Signed Vouch Skills aligned to MCP Skills and mobile companion apps only after core retention is proven.

## Proposed post-v0.1 evolution

Multi-model workspace, user-directed model handoffs and Maker–Checker review are recorded as proposed product evolution, not additions to the locked v0.1 scope. See [Multi-Model Workspace & Maker–Checker](MULTI_MODEL_WORKSPACE_MAKER_CHECKER.md) for the workflow, architecture constraints, staged delivery and validation questions.

## Mandatory v0.1 release gates

1. Mock cloud calls prove masked emails are sent masked and blocked API keys trigger zero outbound calls.
2. Ask-me pauses before dispatch, shows exact diff and sends only after explicit user action.
3. Typed prompts, extracted attachments and recalled memories receive identical policy checks.
4. Project A cannot retrieve Project B data.
5. Local-to-cloud switch visibly updates status and re-evaluates rules.
6. Second-model resume restores structured state; stale leases fail with 409.
7. Every routed operation creates a hash-chained event without raw blocked secrets.
