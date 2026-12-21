# Open Tuck

**User-controlled trust, memory, and continuity infrastructure for multi-model AI workflows.**

- Repository: `samarth-m-lab/open-tuck`
- Website: https://opentuck.com
- Intended npm package / CLI: `opentuck` / `npx opentuck` *(not yet published; do not claim npm reservation or release)*
- Default local database: `~/.opentuck/opentuck.db`

> **Boundary:** Open Tuck governs only data accessed or dispatched through `dispatchThroughPolicyEngine(request)` and its connected MCP tools. It is not a universal endpoint DLP product, cloud SaaS, model router, or compliance certification.

## Three Pillars

- **Tuck Memory** — Persistent, project-scoped local memory backed by SQLite + FTS5.
- **Tuck Continuity** — Immutable, versioned `handoff_packets` with separate `task_leases` so work resumes cleanly across AI clients without copy-paste.
- **Tuck Shield** — Single outbound policy chokepoint (`dispatchThroughPolicyEngine`) enforcing fail-closed scanning, redaction, hard blocks, and 3-tier JIT privacy controls.
- **Trust Evidence** — Append-only, SHA-256 hash-chained `audit_events` that never store raw blocked secrets.

## Locked Default Policy Matrix

| Data category | Local | External cloud |
| --- | --- | --- |
| API keys / secrets | `REDACT` | `BLOCK` |
| Email | `ALLOW` | `REDACT` |
| Phone | `ALLOW` | `REDACT` |
| Personal names | `ALLOW` | `ASK` |
| Financial / ID | `ALLOW` | `ASK` |
| Project documents | `ALLOW` | `ALLOW` |
| Prompt injection | `ASK` | `ASK` |

## Six Locked MCP Tools (v0.1)

Destructive memory deletion is dashboard-only and never exposed to MCP tools.

1. `vouch_list_scopes` — list configured project scopes.
2. `vouch_recall` — FTS5 search strictly constrained to one explicit `scope_id`.
3. `vouch_save` — save memory after secret-pattern checks.
4. `vouch_checkpoint` — append an immutable, versioned handoff packet with separate lease checks.
5. `vouch_resume` — resume the latest authorized handoff packet for a task and scope.
6. `vouch_flag_status` — inspect recent audit events and hash-chain integrity for a task.

These `vouch_*` identifiers are intentional API contracts. Do not rename them.

## Environment Variables

```env
OPENTUCK_SCOPES=demo-client
OPENTUCK_DB=~/.opentuck/opentuck.db
```

## Development

```bash
npm install
npm run build
npm test
```

See `docs/` for the full product specification, UX specification, threat model, architecture, and roadmap.
