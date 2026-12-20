# OpenVouch Architecture

**Status:** Proposed logical architecture; implementation decisions remain subject to workflow validation.

## 1. System context

AI host applications (for example Claude, ChatGPT and Cursor where supported) connect as MCP clients to the OpenVouch MCP service.

The host retains control over when and how it invokes tools and consumes results. OpenVouch is not automatically in every prompt or file path.

## 2. Logical components

1. **Transport and MCP interface** — protocol negotiation, tool schemas, request validation and supported transport.
2. **Authentication** — verify caller identity and organisation membership.
3. **Scope resolver** — derive and validate tenant/project permissions; deny by default.
4. **Tool application layer** — memory list/recall/save and continuity checkpoint/resume/status.
5. **Policy pipeline** — scope checks, secret/PII scanning, content-risk handling and deny/quarantine decisions.
6. **Persistence** — relational records, task packet versions, separate leases and optional vector index.
7. **Evidence ledger** — append-only records for governed operations.
8. **Trust export** — scoped, reproducible reporting over recorded OpenVouch events.

## 3. Data ownership boundaries

Every tenant-owned record must carry an organisation/tenant identifier. Project-owned context and tasks must carry a project scope. Application code must not rely on client-supplied tenant IDs as proof of authority.

The database must enforce isolation in addition to application checks (for example, PostgreSQL row-level security once the database platform is selected).

## 4. Continuity transaction model

- Handoff packet versions are immutable once committed.
- A task has a current version pointer.
- Lease state is stored independently from packet content.
- Checkpoint requires the expected current version and a valid lease or equivalent concurrency condition.
- Competing or stale updates are rejected; they do not silently overwrite.
- Resume returns an authorised packet version and artifact references, not a provider's hidden conversation state.

## 5. Request pipeline

1. Authenticate caller.
2. Resolve tenant and permitted scope from trusted identity/authorisation state.
3. Validate tool input and explicit scope.
4. Evaluate authorisation and policy.
5. Scan inputs or outputs where required.
6. Execute transaction with concurrency constraints.
7. Append evidence event for the outcome.
8. Return the minimum authorised response.

Audit failure handling must be specified before production: governed writes must not succeed without their required evidence event. Prefer a transactional outbox or equivalent atomic pattern.

## 6. Technology direction (not yet locked)

The brief suggests PostgreSQL/pgvector. A likely first implementation is:
- TypeScript service with a maintained MCP SDK.
- PostgreSQL for tenant, project, memory, packet, lease and event records.
- pgvector only when retrieval evaluation demonstrates a need.
- Supabase may be evaluated for managed PostgreSQL and row-level security, but is not locked by this document.
- Automated tests for scope enforcement, concurrency and policy failure.

Do not add a model router, provider API proxy or broad integration catalogue to the MVP.

## 7. Architectural decision gates

Before implementation:
- Verify current MCP SDK and protocol compatibility.
- Select authentication approach and threat assumptions.
- Define RLS policies and test with non-owner database roles.
- Define audit integrity model and deletion/retention interaction.
- Define lease expiry, renewal and recovery semantics.
- Select and evaluate scanners; document false positive/negative limitations.
