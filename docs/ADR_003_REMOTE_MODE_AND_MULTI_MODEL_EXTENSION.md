# ADR-003 — Versioned Remote Mode and Multi-Model Extension

- **Status:** Proposed — founder approval required.
- **Date:** 2026-12-22
- **Decision owner:** Founder
- **Supersedes:** Nothing. This ADR supplements, and does not rewrite, Locked Master Specification v1.0 or D-007/D-008.
- **Related:** ADR-001, ADR-002, HANDOFF_v2_COMPLETE.md, docs/ARCHITECTURE.md, docs/FUTURE_MULTI_MODEL_COLLABORATION.md.

## 1. Problem

The locked v0.1 contract is a local-first TypeScript package, SQLite/FTS5, localhost UI at 127.0.0.1:3141, MCP stdio and six fixed tool identifiers. The 4 January delivery mandate additionally asks for an authenticated hosted workspace, durable remote state, hosted Streamable HTTP MCP, Gemini/OpenAI API workers and Antigravity collaboration.

Those are not small implementation details. They materially extend the deployment, identity, storage and threat model. Treating them as if they were already part of v0.1 would silently contradict D-007 and D-009.

## 2. Proposed decision

Introduce a separately versioned **Remote Mode** product/deployment profile while preserving **Local-Only Mode** as a complete supported mode.

- Local-Only Mode remains governed by Master Specification v1.0 and D-007.
- Remote Mode is a new, explicitly opt-in profile with authenticated hosted state and remote MCP transport.
- Shared domain contracts, policy semantics, checkpoint format and six MCP tool identifiers remain compatible where technically possible.
- Remote Mode may add authenticated APIs, transports and hosted-only capabilities, but may not silently change the local runtime or require cloud services for local operation.
- Multi-model maker/checker/orchestration is treated as a user-directed workflow extension, not automatic model routing or failover.
- Any incompatible schema/tool change requires a new versioned ADR and migration/compatibility plan.

## 3. Compatibility rules

1. Keep all six locked identifiers unchanged: `vouch_list_scopes`, `vouch_recall`, `vouch_save`, `vouch_checkpoint`, `vouch_resume`, `vouch_flag_status`.
2. Keep the packet/lease separation and immutable monotonic checkpoint semantics.
3. Keep `dispatchThroughPolicyEngine(request)` as the only outbound model dispatch chokepoint.
4. Local MCP remains stdio. Remote MCP uses Streamable HTTP; do not introduce legacy HTTP+SSE.
5. Local data remains local. No automatic upload, sync or migration to Remote Mode.
6. Remote Mode requires explicit user sign-in, project membership and server-derived authorisation. Client-supplied IDs are never authority.
7. Local and remote data stores must not be mixed implicitly. Any import/export/sync is an explicit, previewable user action with conflict and provenance handling.
8. Local-only operation must pass an offline test with cloud credentials and hosted services absent.

## 4. Shared contracts and profile-specific adapters

| Concern | Shared contract | Local-Only profile | Remote profile |
|---|---|---|---|
| Scope | Explicit scope ID + resolved authority | Local session and local DB | Verified identity + tenant/project membership |
| Storage | Domain service interfaces | SQLite/FTS5 | PostgreSQL/RLS |
| MCP | Six tool names and schemas | stdio | Streamable HTTP |
| Continuity | Immutable packet + separate lease | SQLite transaction | DB transaction/row locking |
| Policy | Same ALLOW/ASK/REDACT/BLOCK semantics | Local policy service | Hosted policy service |
| Audit | Canonical event schema and hash verification | Local append-only ledger | Tenant-scoped append-only ledger |
| Provider dispatch | Single policy chokepoint | Local/cloud adapter | Hosted API adapter |
| Credentials | No plaintext exposure | OS/local secret store where supported | Server-side encrypted vault/KMS |

## 5. Data portability and sync

Do not promise bidirectional sync in the first hosted release unless it is implemented and tested. The minimum safe path is an explicit export/import package containing:
- manifest with format version, source profile and export timestamp;
- project/scope identifiers mapped without trusting imported identifiers;
- content hashes and provenance;
- checkpoint versions and artifact references;
- policy metadata without secret values;
- audit events with integrity metadata where export is permitted.

Import must preview changes, detect conflicts, reject malformed or cross-tenant references, and never overwrite existing state silently. Credentials, session tokens and provider secrets are excluded from exports by default.

## 6. Migration and rollback

- Create additive migrations; do not mutate the local SQLite schema in place to fit hosted assumptions.
- Back up before migration and verify restore.
- Use expand/contract migrations where a live hosted deployment requires them.
- Record migration version and checksum.
- Define rollback compatibility before applying a migration; destructive down-migrations are not assumed safe.
- Keep Local-Only Mode release and tests independent of Remote Mode deployment.

## 7. Security and privacy consequences

Remote Mode creates new risks: account takeover, tenant isolation failure, network exposure, credential compromise, hosted database misconfiguration, worker compromise and backup leakage. These require a remote-specific threat review and E2E coverage before public access.

Do not claim that local-first privacy properties automatically apply to hosted mode. The UI and Privacy Passport must state where data is processed, stored and sent for the active profile and each provider connection.

## 8. Acceptance criteria

- Local-only package starts and passes its existing tests without hosted environment variables or network access.
- Remote Mode requires authenticated sessions and denies missing/expired/revoked identity.
- Cross-tenant/project/task access is denied at service and database layers.
- Both transports expose the exact six tool identifiers with compatible schemas.
- Checkpoint/lease race tests pass in each storage adapter.
- Provider dispatch has a tested single chokepoint in both profiles.
- No implicit local-to-cloud data movement.
- Export/import is explicit, previewable, provenance-preserving and conflict-safe—or clearly marked unavailable.
- Remote-specific threat model, backup/restore, migration rollback and deployment evidence are complete.

## 9. Open founder decision

Approval of this ADR authorises implementation planning for Remote Mode as a separately versioned extension. It does not by itself approve a specific auth vendor, hosting vendor, production deployment, public beta or provider credentials. Those are governed by ADR-001's deployment spike and explicit release approval.

**Recommendation:** approve the compatibility principle before implementation; choose vendors only after the documented deployment spike. This avoids forcing a rushed hosting choice into the locked local contract.
