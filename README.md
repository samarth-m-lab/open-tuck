<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/logo-light.svg" />
    <img alt="Open Tuck" src="./assets/logo-dark.svg" width="56" />
  </picture>
</p>
<h1 align="center">Open Tuck</h1>
<p align="center">
  <strong>One workspace. Every AI assistant.</strong><br/>
  Shared project context. Coordinated work. Visible privacy controls.
</p>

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
- [Brand and UI system](docs/BRAND_SYSTEM.md)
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
