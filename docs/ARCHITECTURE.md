# Open Tuck Architecture

**Status:** Locked v0.1 architecture derived from Master Specification v1.0.  
**Runtime:** Local-first TypeScript CLI, localhost workspace and MCP stdio service.

## 1. System context

Supported AI clients connect to the Open Tuck MCP stdio service. The local workspace can use on-device providers (such as Ollama) or user-configured external cloud providers (such as Claude, ChatGPT or Gemini) through provider adapters.

The host retains control over when and how it invokes MCP tools. Direct prompts/files sent to external AI applications outside Open Tuck bypass this governance boundary.

## 2. Frozen v0.1 components

1. **CLI/runtime** — starts the local workspace, local API and MCP stdio server.
2. **Local web workspace** — binds to `127.0.0.1:3141`; provides Projects, chat, privacy controls, inspector, memory and continuity UI.
3. **MCP interface** — six locked stdio tools with validated schemas.
4. **Scope and project service** — resolves the active project and enforces explicit scope.
5. **Memory service** — human-readable, inspectable project memory indexed with SQLite FTS5.
6. **Continuity service** — immutable, monotonic handoff packet versions and separate transactional leases.
7. **Shield / JIT policy service** — secret, PII and injection detection; category/project/destination policy; redact, ask or block.
8. **Provider adapters** — local and cloud providers; callable only from the policy dispatch engine.
9. **Activity ledger** — append-only SHA-256 hash-chained event records, excluding raw blocked secrets.
10. **Vouch Report** — one-page, time-bounded export that describes only recorded Open Tuck events.

## 3. Single outbound chokepoint

**Non-negotiable:** every outbound request to a local or cloud model must pass through:

`dispatchThroughPolicyEngine(request)`

No UI component, chat route, file analyser, MCP handler or provider adapter may create a direct alternate provider-call path.

The engine:
1. Resolves trusted project scope and destination policy.
2. Assembles the complete payload: typed prompt + extracted attachment text + recalled project memories + checkpoint context.
3. Runs secret, PII and injection checks over the complete payload.
4. Evaluates per-category policy for the selected project and destination.
5. Pauses for JIT review when ASK, BLOCK or first external-cloud use requires it.
6. Applies permitted redactions; a hard BLOCK cannot be overridden by a send-once action.
7. Appends a hash-chained decision event without raw blocked values.
8. Invokes the selected provider adapter.
9. Records the provider outcome and returns the minimum required result.

Scanner/policy failures fail closed or quarantine. They never fall back to allow.

## 4. Local persistence

One local SQLite database with FTS5 backs v0.1. It stores:
- Project scopes and per-project policy configuration.
- Sanitized/approved memory records and FTS index.
- Immutable handoff packet versions.
- Separate task lease/concurrency state.
- Hash-chained audit events.

New installations use the Open Tuck application data directory `~/.opentuck/opentuck.db`. Any pre-release data at the former `~/.openvouch/vouch.db` path must be backed up and migrated explicitly; never silently discard it.

SQLite FTS queries must always include the explicit scope constraint. FTS relevance is not an access-control mechanism.

## 5. Continuity transaction model

- Packet content is immutable after commit.
- A task has monotonic packet versions.
- Lease state is a separate transactional record.
- Checkpoint validates the expected current version and lease.
- Stale/competing writes are rejected with 409 Conflict.
- Resume returns the latest authorised verified packet and scoped context, not hidden provider session state.

## 6. MCP v0.1 surface

The locked tool identifiers are:
- `vouch_list_scopes`
- `vouch_recall`
- `vouch_save`
- `vouch_checkpoint`
- `vouch_resume`
- `vouch_flag_status`

All handlers use shared application services. None may bypass the scope resolver, policy engine or required audit handling. Destructive purge is UI/CLI-only.

## 7. Explicit non-goals

- Hosted database or mandatory cloud infrastructure.
- Model router, automatic provider failover or silent cross-provider handoffs.
- Universal prompt/file/response inspection outside Open Tuck.
- Enterprise multi-user ABAC, legal holds or external WORM anchoring in v0.1.
- Signed Skills marketplace or mobile companion app in v0.1.
- Compliance certification or guarantee.

## 8. Architecture reference documents

- [Frontend UX and 3-tier JIT specification](FRONTEND_UX_SPEC.md)
- [v0.1 developer implementation plan](IMPLEMENTATION_PLAN_V0_1.md)
- [Future multi-model collaboration proposal](FUTURE_MULTI_MODEL_COLLABORATION.md)
