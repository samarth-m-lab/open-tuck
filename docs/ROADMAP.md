# Open Tuck Roadmap

Dates are intentionally not committed. Product breadth follows observed workflow and paid customer evidence.

## Wave 0 — Discovery and concierge validation

**Goal:** prove the repeated workflow before scaling infrastructure.

- Interview 15–20 boutique cybersecurity/GRC consultancies and fractional CISOs.
- Observe five real workflows.
- Run manual handoff packets and a simple scoped memory workflow.
- Measure reconstruction time, packet completeness, corrections and user trust.
- Offer 3–5 paid design pilots with a defined workflow.
- Record actual workaround, buyer, budget owner and objections.

**Gate:** repeated problem, value of project isolation/evidence and willingness to pay are evidenced. Compliments and free sign-ups are not PMF.

## Wave 1 — Core local wedge (v0.1)

Single-command local workspace (planned package `opentuck`) at `127.0.0.1:3141`), six-tool MCP stdio service and one local SQLite database with FTS5.

Build in this order:

1. **PR 1 — Core Policy Engine, SQLite Schema & Proof Tests:** SQLite/FTS5, separate packet and lease state, secret/PII/injection scanners, single `dispatchThroughPolicyEngine(request)` chokepoint, SHA-256 hash chain and security proof tests.
2. **PR 2 — Calm Two-Pane Chat UI & Three-Tier JIT:** local/cloud destination badges, collapsed Inspector, Tier 1 ambient pill, Tier 2 auto-handled toast, Tier 3 What · Where · How gate and narrowly scoped Remember my choice.
3. **PR 3 — Projects, File Ingestion & Continuity UI:** isolated Projects, text/code/PDF/DOCX extraction through the same policy engine, editable Memory list and checkpoint/resume UX.
4. **PR 4 — MCP Bridge, Activity Ledger & One-Page Report:** six locked MCP stdio tools, hash-chain verifier UI and truthful, time-bounded report.

### Seven mandatory v0.1 release gates

1. **Zero-bypass:** redacted email is masked in intercepted mock cloud requests; blocked API keys cause zero outbound network calls.
2. **True ASK:** pause before dispatch, show exact diff and send only after explicit action.
3. **Full payload inspection:** files and recalled memory receive the same checks as typed prompts.
4. **Hard project isolation:** Project A queries/MCP calls return zero Project B records.
5. **Explicit cloud warning:** local-to-cloud transition visibly updates status and re-evaluates rules.
6. **Verified continuity:** second model restores exact structured packet; stale lease returns 409.
7. **Honest hash-chained ledger:** every routed operation is recorded without raw blocked secrets; tampering is detected.

## Wave 2 — Team and governance expansion

Only when paid customers request and fund it:
- Tauri v2 native desktop packaging.
- Multi-user ABAC.
- Retention and legal holds.
- Isolated envelope-encrypted tokenization vaults.
- External WORM hash-chain anchoring.
- Live shareable Trust Centre links.

## Wave 3 — Ecosystem (deferred)

Only after core retention is proven:
- Signed Skills distribution aligned with MCP Skills.
- Mobile companion applications.
- Broader ecosystem distribution.

## Future product direction proposal

Maker–Checker and multi-model collaboration are documented separately in [FUTURE_MULTI_MODEL_COLLABORATION.md](FUTURE_MULTI_MODEL_COLLABORATION.md). This is a post-v0.1 proposal; its priority and relationship to Wave 3 require a separate product decision after usage evidence.

## Metrics

- Time to reconstruct task state before/after.
- Checkpoint completion and resume success.
- Packet correction rate.
- Weekly repeat checkpoint/resume per engagement.
- Scope-denial and false-positive rates.
- Scanner error/quarantine rate.
- Paid pilot conversion and renewal.
- Support time per active engagement.
