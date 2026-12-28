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
- [Audit, brand, and SEO review](docs/AUDIT_AND_SEO_REVIEW.md)

## Status

Pre-PMF / active local-first implementation. No customer interviews, paid pilots, activation, retention or renewal evidence is represented as completed in this repository.

## Open Core & Licensing

The local-first Open Tuck core (CLI, SQLite/FTS5 memory, Tuck Continuity, Tuck Shield, Trust Evidence ledger, and six locked MCP tools) is open source under the [MIT License](LICENSE). Optional commercial extensions (such as team/remote governance, managed orchestration, and executive assistant modules) are developed and licensed separately outside this repository.

## Environment Variables & Development

```env
OPENTUCK_SCOPES=demo-client
OPENTUCK_DB=~/.opentuck/opentuck.db
```

```bash
npm install
npm run typecheck
npm run build
npm test
```

Run the built CLI locally (before npm publication):

```bash
node dist/index.js ui
node dist/index.js mcp --scopes client-a,client-b
node dist/index.js doctor
node dist/index.js export --scope demo-client --format md
```

`doctor` / `status` exits with code `1` if the Node runtime is below `20.19.0`, SQLite FTS5 is unavailable, the hash-chained audit ledger fails verification, or `.keystore` is group/world readable.

> **Note on npm 12 & native bindings:** `better-sqlite3` uses native install scripts (`prebuild-install || node-gyp rebuild --release`). On npm 12, approve its install script via `npm rebuild better-sqlite3` or `"allowScripts": { "better-sqlite3": true }` in `package.json`.

## Documentation

- [Getting Started (v0.1)](docs/GETTING_STARTED.md) - First five minutes in offline Policy Sandbox, no API key required.
- [MCP Compatibility Matrix](docs/MCP_COMPATIBILITY.md) - Verified transport status, OS config paths, and honest host test status.
- [Gemini + Antigravity Integration](docs/GEMINI_ANTIGRAVITY_MOBILE_INTEGRATION.md) - Local Antigravity MCP setup and Gemini mobile constraints.
- [Privacy & Data Lifecycle](docs/PRIVACY_AND_DATA_LIFECYCLE.md) - Local storage, API key storage, retention, backup, and deletion.
- [Troubleshooting](docs/TROUBLESHOOTING.md) - Exact errors and recovery steps (including npm 12+ SQLite bindings).
- [Security Policy](SECURITY.md) - Vulnerability reporting and local `owner_id` scope note.
