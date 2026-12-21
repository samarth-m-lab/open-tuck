# Open Tuck — v0.1 Developer Implementation Plan

**Status:** Implementation handoff derived from the locked Master Specification v1.0.  
**Release target:** Local-first CLI + localhost workspace + MCP stdio server.  
**Package identity:** Intended npm package `opentuck`; publication and registry eligibility are pending.  
**Primary database:** One local SQLite database with FTS5. No mandatory cloud database, hosted service or API key.

## 1. Frozen v0.1 architecture

- CLI entry point: intended `npx opentuck`.
- Local web UI: bind only to `127.0.0.1:3141` by default.
- MCP transport: stdio for v0.1.
- Persistence: local SQLite + FTS5.
- Provider support: local providers (e.g. Ollama) and user-configured external providers through adapters.
- All provider-bound requests pass through exactly one policy chokepoint: `dispatchThroughPolicyEngine(request)`.
- No UI component, chat route, file analyser or MCP tool may call Ollama or a cloud provider directly.
- No cloud account, hosted database or API key is required for local-only use.

### Local data directory

Use the Open Tuck-branded application data directory for new installations: `~/.opentuck/opentuck.db`. If development builds have already created data in the former `~/.openvouch/vouch.db` location, do not silently discard it; implement a one-time backup-and-migrate path before changing the location in a released build.

## 2. Module boundaries

| Module | Responsibility | Must not do |
|---|---|---|
| `src/db.ts` | SQLite connection, migrations, prepared queries, FTS5 maintenance, audit append | Call providers or make policy decisions |
| `src/scopes.ts` | Create/list/resolve explicit project scopes and enforce scope checks | Trust a client-supplied scope as authority |
| `src/memory.ts` | Save, search and retrieve scoped memory | Return unscanned content to an external destination |
| `src/continuity.ts` | Immutable packet versions, checkpoint/resume, lease acquisition/expiry | Store lease state inside packet JSON |
| `src/shield/` | Secret, PII and injection detectors; policy evaluation; transformations | Send network requests |
| `src/policy/dispatch.ts` | Sole outbound provider dispatch chokepoint | Permit alternate provider-call paths |
| `src/providers/` | Local/cloud provider adapters invoked only by dispatch engine | Be imported by UI/MCP handlers for direct calls |
| `src/audit.ts` | Append-only SHA-256 hash-chained event records and verifier | Store raw blocked secrets |
| `src/mcp/` | Six MCP stdio tool handlers, input/output schemas | Bypass application services or policy engine |
| `src/server/` | Bind localhost UI/API to loopback only | Bind to 0.0.0.0 by default |
| `src/ui/` | Chat, projects, privacy centre, inspector and JIT surfaces | Call provider adapters directly |

Names are proposed module boundaries, not permission to impose a new framework or rewrite existing working code. Inspect the repository and current dependencies before implementation.

## 3. SQLite schema baseline

The following DDL preserves the locked v1.0 schema. Add migrations only when required by an approved, documented decision.

```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = FULL;

CREATE TABLE scopes (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  policies_json TEXT NOT NULL,
  cloud_approved_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE memories (
  id TEXT PRIMARY KEY,
  scope_id TEXT NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
  content_clean TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  source_client TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','quarantined','purged')),
  created_at TEXT NOT NULL
);

CREATE VIRTUAL TABLE memories_fts USING fts5(
  content_clean,
  scope_id UNINDEXED,
  memory_id UNINDEXED
);

CREATE TABLE handoff_packets (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  scope_id TEXT NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  packet_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(scope_id, task_id, version)
);

CREATE TABLE task_leases (
  scope_id TEXT NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  locked_version INTEGER NOT NULL,
  active_client TEXT NOT NULL,
  lease_expires_at TEXT NOT NULL,
  PRIMARY KEY (scope_id, task_id)
);

CREATE TABLE audit_events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  scope_slug TEXT NOT NULL,
  destination TEXT NOT NULL,
  jit_tier TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  row_hash TEXT NOT NULL
);
```

Implementation notes:
- Use parameterised SQL and explicit transactions.
- Every FTS query must constrain the requested `scope_id`; never rely on search ranking to enforce isolation.
- Keep packet JSON immutable after insert. A checkpoint creates the next monotonic version.
- Lease state is a separate row keyed by `scope_id + task_id`.
- Define and test deterministic event canonicalisation before hashing. A suggested formula is SHA-256 over the previous hash plus canonical event fields; lock the exact byte representation in tests.
- Audit verification must detect modified, removed or reordered rows.
- Never write raw blocked secrets to audit details, application logs, errors or test snapshots.

## 4. Handoff packet and lease contract

A packet contains: `task_id`, `scope_id`, `version`, `goal`, `locked_decisions`, `last_completed`, `open_steps`, `artifacts`, `verification_evidence`, `updated_at`.

Lease state is independent and contains: `task_id`, `scope_id`, `expected_version`, `active_client`, `lease_expires_at`.

Checkpoint rules:
1. Resolve the authenticated local session and explicit scope.
2. Acquire or validate the lease in a transaction.
3. Compare the expected version with the current version.
4. Reject stale or competing writes with HTTP/API conflict status 409.
5. Insert a new immutable packet version and advance current state atomically.
6. Release/expire the lease according to the documented lease lifecycle.
7. Record the outcome in the audit ledger.

Resume returns the latest authorised verified packet and scoped context. It does not clone or restore a hidden provider session.

## 5. Single outbound policy chokepoint

Reference contract:

```ts
type DispatchRequest = {
  scopeId: string;
  scopeSlug: string;
  prompt: string;
  files: Array<{ name: string; extractedText: string }>;
  memories: Array<{ id: string; content: string }>;
  checkpointContext?: unknown;
  model: {
    id: string;
    name: string;
    type: "local" | "cloud";
  };
  userJitDecision?: {
    action: "cancel" | "mask_and_send" | "send_ask_category_once";
    rememberedRule?: boolean;
  };
};

async function dispatchThroughPolicyEngine(req: DispatchRequest) {
  // 1. Resolve trusted scope and policy.
  // 2. Assemble the complete payload: prompt + file text + recalled memories + checkpoint context.
  // 3. Scan the complete payload for secrets, PII and prompt-injection indicators.
  // 4. Evaluate category policy for the selected project and destination.
  // 5. If ASK, BLOCK, or first cloud use requires review, return JIT_REQUIRED without dispatch.
  // 6. Apply permitted redactions; BLOCK remains non-overridable.
  // 7. Append the hash-chained decision event without raw blocked values.
  // 8. Invoke the selected provider adapter.
  // 9. Record provider outcome and return the minimum necessary response.
}
```

This is a contract outline, not production-ready code. The implementation must define error types, cancellation semantics, timeouts, provider response handling and audit transaction behaviour.

### Dispatch invariants

- Every provider adapter call originates inside the policy engine.
- The exact assembled payload is what scanners inspect.
- Files, retrieved memories and checkpoint context receive the same policy treatment as typed prompts.
- ASK pauses before dispatch.
- BLOCK produces zero outbound provider calls for the blocked payload.
- Redaction is applied before provider invocation.
- First cloud use per project requires the configured JIT approval.
- Audit events record decision metadata and hashes, never raw blocked secrets.
- Scanner errors fail closed or quarantine; never fall back to allow.
- Provider failure is not silently retried through a different provider.

## 6. Six locked MCP stdio tools

Keep the identifiers from the locked v1.0 contract; product branding does not silently rename API identifiers.

| Tool | Access | Contract |
|---|---|---|
| `vouch_list_scopes` | Read-only | List only scopes permitted for the active session |
| `vouch_recall` | Read-only | FTS5 search within one explicit scope; scan retrieved output before returning |
| `vouch_save` | Write, gated | Run secret/PII/injection checks; return saved, sanitized, quarantined or blocked |
| `vouch_checkpoint` | Write, leased | Save monotonic packet version; stale lease returns 409 |
| `vouch_resume` | Read-only | Load latest verified packet plus authorised scoped context |
| `vouch_flag_status` | Read-only | Report whether a prior write was approved, sanitized, quarantined or blocked |

Destructive scope deletion/purge remains authenticated UI/CLI-only and is never exposed as an agent-callable MCP tool in v0.1.

## 7. Ordered implementation PRs

### PR 1 — Core Policy Engine, SQLite Schema & Proof Tests
- `db.ts`: SQLite migrations, FTS5 and hash-chain storage.
- `continuity.ts`: immutable handoff packet versions and separate transactional leases.
- Pluggable secret, PII and injection scanners.
- `dispatchThroughPolicyEngine` as the only provider-call chokepoint.
- Automated proof tests for zero-bypass blocking, scope isolation, 409 stale-lease rejection, fail-closed scanner errors and audit tamper detection.

**Do not start PR 2 until PR 1's security tests pass.**

### PR 2 — Calm Two-Pane Chat UI & Three-Tier JIT
- Localhost workspace, left navigation + center chat.
- Green on-device/local and amber external-cloud destination badges.
- Right Inspector drawer collapsed by default.
- Tier 1 ambient pill, Tier 2 non-blocking toast and Tier 3 What · Where · How gate.
- Exact outgoing payload diff and confidence labels.
- Project + destination + category-scoped Remember my choice persistence.

### PR 3 — Projects, File Ingestion & Continuity UI
- Isolated project creation and selection.
- Plain text, code, PDF and DOCX extraction.
- File content passes through the same policy chokepoint as prompts and memories.
- Editable scoped Memory list.
- One-click checkpoint creation and resume across supported models.
- Explicit lease conflict handling and user-readable recovery.

### PR 4 — MCP Bridge, Activity Ledger & One-Page Report
- Wire six MCP stdio tools to the shared SQLite/application services.
- Hash-chain verifier UI.
- Print-ready one-page Vouch Report with explicit scope and date window.
- Report totals exactly reconcile to the selected event set.
- No claim that the report covers direct activity outside Open Tuck.

## 8. Seven mandatory v0.1 release gates

1. **Zero-bypass proof:** intercepted mock cloud HTTP confirms REDACT emails arrive masked and BLOCK API keys cause zero outbound network calls.
2. **True Ask-Me interception:** ASK pauses before dispatch, displays exact diff and sends only after explicit user action.
3. **Full payload inspection:** attached files and recalled memories receive the same policy checks as typed prompts.
4. **Hard project isolation:** queries, memory recalls and MCP calls in Project A return zero rows from Project B.
5. **Explicit cloud warning:** switching from local to cloud visibly updates workspace status and re-evaluates rules.
6. **Verified continuity:** a second model restores exact structured checkpoint state; stale leases fail with 409 Conflict.
7. **Honest hash-chained ledger:** every routed operation writes an append-only hash-chained row without raw blocked secrets.

## 9. Engineering workflow for the coding agent

- Inspect repository structure, dependencies, existing code and tests before editing.
- Preserve the locked spec; document any conflict before proposing a change.
- Use short-lived branches and one PR per implementation stage.
- Make small diffs; no broad rewrites.
- Add tests with every behaviour change.
- Run formatting, lint, type checks, unit tests, integration tests and build.
- Run adversarial tests for policy bypass and cross-scope access.
- Inspect actual diffs and generated files for accidental changes or secrets.
- Do not merge, publish or deploy without review and explicit release approval.
- Report completed work with exact files, commands, outputs and unresolved risks; never claim a test passed unless it was run.

## 10. Out of scope for v0.1

- Maker–Checker or autonomous multi-model orchestration.
- Model routing, automatic provider failover or hidden session cloning.
- Universal DLP or visibility into direct prompts/files sent outside Open Tuck.
- Team/enterprise ABAC, legal holds, external WORM anchoring and hosted Trust Centre.
- Signed Skills marketplace and mobile companion app.
- Compliance certification or legal guarantee.
