# Open Tuck

**Trust every context. Continue every task.**

The missing memory and trust layer for AI: a local-first workspace for client-scoped memory, verified task continuity and user-controlled data sharing across supported AI assistants.

## Product boundary

Open Tuck provides a local workspace and MCP-connected service for controlled access to client-scoped project memory and versioned task handoffs, with policy checks and evidence for operations routed through Open Tuck.

Open Tuck is not:
- A universal DLP firewall that inspects every prompt, file or model response.
- A model router or automatic provider failover system.
- A guarantee of downstream provider retention or training behaviour.
- A compliance certification or guarantee.

The host application decides when its MCP client calls Open Tuck. Direct prompts or files pasted into external chat apps bypass Open Tuck. Only data accessed or written through the workspace and connected tools is within the governance and audit boundary.

## Product pillars

- **Tuck Memory:** inspectable, scope-bound project memory with provenance.
- **Tuck Continuity:** immutable, versioned task handoffs with separate leases.
- **Tuck Shield:** local policy checks, JIT privacy decisions and permitted transformations.
- **Trust Evidence:** hash-chained records and truthful reports of recorded Open Tuck activity.

## Initial customer hypothesis

Boutique cybersecurity / GRC consultancies and fractional CISOs:
- 3–20 practitioners.
- 5–20 active client engagements.
- Use two or more AI tools weekly.
- Handle confidential client evidence and recurring assessments.

This remains a hypothesis, not validated product-market fit.

## v0.1 target

A single-command local workspace (planned CLI: `npx opentuck`) serving:
- Local web UI at `127.0.0.1:3141`.
- Six-tool MCP stdio server.
- One local SQLite database with FTS5.
- Isolated Projects, Tuck Memory and Tuck Continuity.
- Three-tier JIT privacy UX.
- Hash-chained Activity Ledger and a one-page Vouch Report.

The npm package is not yet published. Do not treat `npx opentuck` as installable until a verified release exists.

## Locked MCP tools

`vouch_list_scopes`, `vouch_recall`, `vouch_save`, `vouch_checkpoint`, `vouch_resume`, `vouch_flag_status`.

Destructive scope deletion/purge is authenticated UI/CLI-only and is never an agent-callable MCP tool in v0.1.

## Project documents

- [Product specification](docs/PRODUCT_SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Frontend UX and 3-tier JIT specification](docs/FRONTEND_UX_SPEC.md)
- [v0.1 developer implementation plan](docs/IMPLEMENTATION_PLAN_V0_1.md)
- [Future multi-model collaboration proposal](docs/FUTURE_MULTI_MODEL_COLLABORATION.md)
- [Threat model](docs/THREAT_MODEL.md)
- [MVP roadmap](docs/ROADMAP.md)
- [Engineering principles](docs/ENGINEERING_PRINCIPLES.md)
- [Decision log](docs/DECISIONS.md)

## Status

Pre-PMF / concept stage. No customer interviews, paid pilots, activation, retention or renewal evidence is represented as completed in this repository.

## Environment Variables & Development

```env
OPENTUCK_SCOPES=demo-client
OPENTUCK_DB=~/.opentuck/opentuck.db
```

```bash
npm install
npm run build
npm test
```

> **Note on npm 12 & native bindings:** `better-sqlite3` uses native install scripts (`prebuild-install || node-gyp rebuild --release`). On npm 12, approve its install script via `npm install-scripts approve better-sqlite3` if blocked.

### Remote Mode / 4 January delivery handoff

- [Unified finished-product handoff](docs/HANDOFF_v2_COMPLETE.md)
- [ADR-001 — Hosted + local hybrid architecture](docs/ADR_001_ARCHITECTURE_AND_SCHEMA.md)
- [ADR-002 — Shield, MCP and provider adapters](docs/ADR_002_SHIELD_MCP_AND_ADAPTERS.md)
- [ADR-003 — Versioned Remote Mode extension](docs/ADR_003_REMOTE_MODE_AND_MULTI_MODEL_EXTENSION.md)
- [Founder decision gate](docs/FOUNDER_DECISION_GATE_4_JAN.md)
- [Provider integration and privacy verification](docs/PROVIDER_INTEGRATION_AND_PRIVACY_VERIFICATION.md)
- [Deployment and operations runbook](docs/DEPLOYMENT_OPERATIONS_RUNBOOK.md)
- [Antigravity execution runbook](docs/AG_EXECUTION_RUNBOOK.md)
