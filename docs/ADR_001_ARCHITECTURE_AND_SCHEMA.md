# ADR-001 — Hosted + Local Hybrid Architecture and Data Model

- **Status:** Proposed — founder approval required before implementation changes.
- **Date:** 2026-12-22
- **Decision owner:** Founder
- **Related authority:** Governing Product Vision v1.1; Locked Master Specification v1.0; existing `docs/ARCHITECTURE.md`.

## Context

The current repository is a TypeScript local-first package using `better-sqlite3`, SQLite/FTS5 and MCP SDK. The current Vercel configuration serves the static `demo/` directory. It is not a Next.js/Drizzle/Postgres application. Vision v1.1 requires both genuine Local-Only Mode and explicitly hosted authenticated Remote Mode. The 4 January target requires durable shared hosted state and a remote MCP endpoint.

## Proposed stack

| Layer | Proposed choice | Reason / constraint |
|---|---|---|
| Web app/API | Next.js App Router, TypeScript | Unified UI, server APIs, streaming |
| UI | Tailwind CSS + existing locked Carbon/Zinc, Cobalt/Indigo/Yellow tokens and Tucked Fold assets | Preserve approved brand |
| Data access | Drizzle ORM behind shared StorageAdapter/service interfaces | Typed schema and migrations; avoid leaking DB details into domain services |
| Remote database | PostgreSQL with RLS plus mandatory server-side authorisation | Durable multi-instance state and defence in depth |
| Local database | Existing SQLite + FTS5 adapter | Preserve local-first contract and no-cloud mode |
| Auth | Select Supabase Auth or Clerk after a short ADR sub-decision/PoC | Must support secure sessions, tenant membership and server verification; do not mix providers |
| Hosting | Railway is first candidate for web/API, worker and Streamable HTTP MCP | Persistent runtime/worker and streaming; verify domains, TLS, deploy, health, regions and cost |
| Alternative hosting | Fly.io / Render / Vercel + separate persistent service | Compare operational fit; do not assume serverless functions can host durable workers or shared SQLite |
| Secrets | Platform secret manager + envelope-encrypted BYOK records | No browser exposure; key rotation and access audit |
| Jobs | Durable DB-backed task queue/worker initially | Avoid introducing Redis unless measured need; idempotent jobs and bounded concurrency |

### Stack selection rule

This ADR proposes Next.js + TypeScript + Tailwind + Drizzle + PostgreSQL/RLS + SQLite/FTS5 + one auth provider + Railway candidate. Before final lock, run a small deployment spike for streaming, remote MCP Streamable HTTP, background worker, Postgres migrations, auth callback, custom domain and rollback. Pick Supabase Auth vs Clerk and Railway vs alternative based on that evidence. Do not keep multiple auth/hosting implementations.

## Decision

Create a hosted Remote Mode as a separately versioned deployment profile while preserving the existing local package/runtime. Shared domain services and policy contracts are reused; storage, identity and transport adapters differ. No hosted feature may silently become a dependency of Local-Only Mode.

## Logical service boundaries

- `IdentityService`: resolve verified user, tenant membership and session.
- `ScopeAuthorizer`: deny-by-default personal/project/task access.
- `ProjectService`, `ConversationService`, `TaskService`, `ArtifactService`.
- `MemoryService`: scope-bound save/search/retrieve; FTS relevance never grants access.
- `ContinuityService`: immutable checkpoint versions and separate leases.
- `PolicyService`: inbound/untrusted-content and outbound provider policy.
- `dispatchThroughPolicyEngine(request)`: sole outbound provider dispatch path.
- `ProviderRegistry`: adapters and capability metadata; no direct UI-to-provider calls.
- `CredentialVault`: encrypt/decrypt credentials only server-side; rotate/revoke.
- `AuditService`: append-only SHA-256 chain and verifier.
- `UsageService`: provider usage/cost estimates, budgets and approvals.
- `JobService`: durable, idempotent task execution; explicit user controls.
- `MCPTransport`: Streamable HTTP remote and stdio local, both calling shared services.

## Proposed relational schema

All tables use UUID/ULID primary keys; timestamps UTC; tenant-owned rows include `tenant_id`; use composite foreign keys where practical to prevent cross-tenant references. RLS is defence in depth, not a replacement for application authorisation. Never trust client-provided tenant/project/scope IDs.

| Table | Key fields / constraints |
|---|---|
| users | id, auth_subject unique, created_at, status |
| tenants | id, name, created_at |
| tenant_memberships | tenant_id, user_id, role, status; unique tenant/user |
| projects | id, tenant_id, name, description, instructions, status, created_by |
| project_memberships | project_id, tenant_id, user_id, role; unique project/user |
| scopes | id, tenant_id nullable for personal, project_id nullable, type personal/project/task, owner_user_id, policy_json; enforce valid scope shape |
| conversations | id, tenant_id, project_id, scope_id, title, created_by, timestamps |
| messages | id, conversation_id, tenant_id, role, provider_connection_id nullable, content_ref/content_clean, status, created_at; sensitive content handling policy applies |
| memories | id, tenant_id, scope_id, content_clean, content_hash, provenance, status, created_by, timestamps |
| files | id, tenant_id, project_id, object_key, media_type, size, hash, scan_status, extracted_text_ref, uploader_id |
| tasks | id, tenant_id, project_id, title, description, owner_agent_id, status, priority, expected_artifact, created_by, timestamps |
| task_dependencies | tenant_id, task_id, depends_on_task_id; no self-edge; cycle detection in service |
| artifacts | id, tenant_id, project_id, task_id, owner_agent_id, kind, storage_ref, content_hash, version, git_branch, commit_sha, created_at |
| checkpoints | id, tenant_id, project_id, task_id, version, packet_json, packet_hash, created_by, created_at; unique task/version; immutable update denied |
| leases | tenant_id, task_id, expected_version, holder_agent_id, lease_expires_at, updated_at; separate from checkpoint |
| provider_connections | id, tenant_id, owner_user_id, provider, connection_type, encrypted_credential_ref, endpoint, capabilities_json, status, created_at, revoked_at |
| privacy_passports | id, provider_connection_id, product/model, account_scope, data_path, training_terms, retention_terms, source_url, verified_at, confidence, status |
| agent_roles | id, tenant_id, project_id, role_name, instructions, capability_requirements, enabled |
| agent_assignments | id, tenant_id, project_id, task_id, role_id, connection_id, authorised_context_refs, status, assigned_by |
| usage_events | id, tenant_id, project_id, task_id, connection_id, input/output tokens nullable, cost_amount nullable, currency, source, occurred_at |
| budgets | id, tenant_id, project_id nullable, connection_id nullable, limit_amount, currency, period, approval_policy |
| audit_events | tenant_id, seq, occurred_at, actor, action, scope_ref, destination, policy_decision, metadata_minimised, prev_hash, row_hash; append-only |
| idempotency_keys | tenant_id, actor_id, key, operation, response_ref, expires_at; unique tenant/actor/key |
| notifications | id, tenant_id, user_id, kind, payload_minimised, read_at, created_at |

### Schema rules
- Add tenant-aware composite foreign keys and RLS policies to every tenant-owned table.
- Personal scope is user-owned; project/task scope requires active project membership and task assignment/permission.
- Use object storage for large files/artifacts; DB stores metadata and content hashes. File content references remain permission-checked.
- FTS/semantic search returns candidate IDs only; every result is re-authorised before content is returned.
- Checkpoint JSON is immutable. New checkpoint means new version. Lease state is a separate transactional row.
- Audit append and relevant state transition should be atomic where feasible; use transactional outbox if external worker delivery is involved.
- Audit chain canonicalisation, hash fields and concurrency sequencing must be deterministic and tested.
- Usage data may be incomplete; record source and confidence. Never invent cost/token values.

## RLS and authorisation model

- Derive user identity from verified auth session/token on server.
- Resolve tenant membership and project/task grants server-side on every request.
- RLS policies deny by default and bind rows to verified identity/tenant membership; no client-supplied role claims without server validation.
- MCP tokens are scoped, revocable and mapped to a verified user/tenant/project/agent identity.
- Service-role credentials are server-only, never sent to browser or MCP clients.
- Add adversarial tests for direct SQL/RLS access, API-level checks, object storage and search results.

## Credential vault

Use envelope encryption: a KMS/platform-managed master key wraps per-record data-encryption keys; AES-256-GCM encrypts provider credential payloads with unique nonce and authenticated metadata (tenant, owner, provider, credential version) as AAD. Store ciphertext, nonce, tag, key version and metadata; never store plaintext. Keep master/wrapping key outside DB. Rotation/revocation, least privilege, access audit and backup recovery are required. If KMS is unavailable in selected platform, do not invent a secure substitute—raise an ADR and use a vetted secret manager.

## Task state machine

Allowed transitions (all actor/role and ownership checked):
- queued → assigned | cancelled
- assigned → running | blocked | cancelled
- running → awaiting_approval | succeeded | failed | cancelled | blocked
- awaiting_approval → running | succeeded | cancelled | blocked
- failed → queued (explicit retry, idempotency key, bounded attempts)
- blocked → assigned (only after policy/user resolution; hard BLOCK cannot be overridden)
- succeeded/cancelled are terminal unless a new task/version is created.

Every transition records actor, timestamp, reason, task version and audit event. Pause is cooperative: cancellation token/worker heartbeat required; never claim stopped until worker confirms.

## Checkpoint and lease transaction

1. Authenticate and resolve scope.
2. Verify task ownership/assignment and expected version.
3. Acquire/renew lease transactionally.
4. Compare expected version with latest checkpoint.
5. Reject stale/conflicting writes with 409.
6. Insert immutable next checkpoint and append audit event atomically.
7. Release/expire lease; record outcome.
8. Make retries idempotent.

## Operational requirements

- Health/readiness endpoints; worker heartbeat; structured redacted logs; error and latency metrics.
- Backups, restore drill, migration rollback and object-store lifecycle.
- Rate limiting by user/tenant/connection and task concurrency caps.
- Database pool/connection limits and streaming disconnect handling.
- Separate dev/staging/production projects and credentials.
- No production migration/deploy without founder approval.

## Consequences and unresolved approvals

- Hosted profile adds operational cost and a new trust boundary.
- Local and hosted data are not automatically synchronised; any sync requires explicit user choice and a separate threat model.
- Auth provider and hosting candidate must be selected by evidence spike.
- This ADR changes deployment/storage/identity contracts and requires explicit founder approval before implementation.
