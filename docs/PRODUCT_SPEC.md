# Open Tuck Product Specification

**Status:** Locked v0.1 product baseline, with validation still required  
**Stage:** Pre-PMF / concept  
**Source of truth:** Open Tuck Master Specification v1.0 (formerly OpenVouch; product rename does not change its technical contracts).

## 1. Product statement

Open Tuck is a local-first AI workspace and Model Context Protocol (MCP) service that gives supported AI assistants controlled access to client-scoped project memory and versioned task handoffs. It combines persistent work continuity with transparent, user-controlled data sharing.

## 2. Foundational promises

- **Your AI, your choice:** use on-device local models or user-configured external cloud providers.
- **Your data, your rules:** granular per-category sharing controls (ALLOW, ASK, REDACT, BLOCK) enforced locally before data leaves the machine.
- **Your work, everywhere:** save structured Handoff Packets in one supported assistant and resume verified work in another through explicit, user-confirmed checkpoints.

## 3. Job to be done

“When I return to a client engagement in a different AI tool, help me restore the correct project state—decisions, open work and evidence—without exposing another client’s context or starting from scratch.”

Initial buyer hypothesis: partner, practice lead or fractional CISO. Daily user: consultant or analyst.

## 4. Product pillars

### 4.1 Tuck Memory
A client/project vault for selected facts, decisions, constraints, references and approved summaries. Every record is scope-bound, inspectable and carries source/provenance metadata. Retrieval is explicit and scoped; no cross-scope retrieval by default.

### 4.2 Tuck Continuity
A structured, versioned checkpoint containing task identifier and goal, locked decisions and constraints, last completed step, open steps, artifact references, verification evidence/status and monotonic version.

Lease/concurrency state is a separate transactional record. A packet is an explicit snapshot and does not restore a hidden provider session.

### 4.3 Tuck Shield
Local policy checks on the complete payload before provider dispatch:
- Secret and PII detection.
- Prompt-injection risk detection/quarantine.
- Project/scope and destination checks.
- ALLOW, ASK, REDACT and BLOCK policy actions.
- Deny or quarantine on mandatory policy/scanner failure.

This is not a universal prompt/file/model-response firewall. Direct use of external chat applications can bypass Open Tuck.

### 4.4 Trust Evidence
Append-only SHA-256 hash-chained events for operations routed through Open Tuck, including timestamp, scope, destination, JIT tier, action and safe details. A report is limited to recorded events and must not imply visibility into all AI use or prove legal compliance.

## 5. Three-tier JIT privacy UX

The default workspace is a calm two-pane layout (left navigation + wide center work area). The Payload & Policy Inspector is a right-hand slide-over, collapsed by default.

- **Tier 1 — Ambient:** clean/local allowed message; no interruption, quiet pill such as “Stayed on device · Ollama”.
- **Tier 2 — Auto-handled:** policy automatically redacts an approved category/destination; send transformed content and show a non-blocking toast/pill with Inspect.
- **Tier 3 — Focused JIT gate:** ASK, BLOCK or first use of an external cloud destination pauses before dispatch and shows What · Where · How, exact outgoing diff and equal-weight user actions.

Remember my choice is scoped to the current project + destination + data category. A remembered preference cannot override a hard BLOCK for secrets. The exact UI requirements are in [FRONTEND_UX_SPEC.md](FRONTEND_UX_SPEC.md).

## 6. Default category policy matrix

| Category | Detection | Local default | External cloud default |
|---|---|---:|---:|
| API keys & secrets | Pattern + entropy | REDACT | BLOCK |
| Email | High-confidence pattern | ALLOW | REDACT |
| Phone | High-confidence pattern | ALLOW | REDACT |
| Personal names | Heuristic | ALLOW | ASK |
| Financial / ID | PAN, card Luhn, account IDs | ALLOW | ASK |
| Project documents | Attached files and scoped memory | ALLOW | ALLOW |

The defaults are configurable per category, project and destination type. Scanner confidence and limitations must be visible. Scanner errors fail closed or quarantine.

## 7. Initial MCP tool contracts

The locked v0.1 tool identifiers are:
1. `vouch_list_scopes`: list only scopes the active session may discover.
2. `vouch_recall`: FTS5 search within one explicit scope; scan retrieved output before returning.
3. `vouch_save`: run secret/PII/injection checks; return saved, sanitized, quarantined or blocked.
4. `vouch_checkpoint`: save a monotonic packet version under a separate transactional lease; stale lease returns 409.
5. `vouch_resume`: load the latest verified packet plus authorised scoped context.
6. `vouch_flag_status`: report whether a prior write was approved, sanitized, quarantined or blocked.

All tools require validated identity/session, explicit scope resolution, input validation, policy evaluation and audit handling. Destructive scope purge is authenticated UI/CLI-only, never an agent-callable tool in v0.1.

## 8. v0.1 technical constraints

- Single local SQLite database with FTS5.
- Local workspace at `127.0.0.1:3141`.
- MCP stdio transport.
- All model-bound traffic passes through the single `dispatchThroughPolicyEngine(request)` chokepoint.
- Inspect the complete assembled payload: prompt + attachment text + recalled memories + checkpoint context.
- Hash-chained audit records must not store raw blocked secrets.
- No mandatory cloud database, cloud service or API key for local-only use.

## 9. Release gates

- Cross-project isolation returns zero records from other scopes.
- Missing/ambiguous scope is denied.
- Stale leases cannot overwrite newer packet versions; return 409.
- ASK pauses before dispatch and requires an explicit user decision.
- BLOCK causes zero outbound provider calls for blocked unredacted payloads.
- Attachments and recalled memory receive the same policy checks as typed prompts.
- First cloud use visibly warns and re-evaluates project rules.
- Audit hash-chain tampering is detected; report totals reconcile to selected events.
- No raw blocked secrets in logs, events, screenshots or test fixtures.

## 10. Explicitly deferred

- Autonomous Maker–Checker orchestration and model routing.
- Automatic provider failover or hidden session cloning.
- Universal DLP or visibility into direct external chat usage.
- Team/enterprise ABAC, legal holds, external WORM anchoring and hosted Trust Centre.
- Signed Skills marketplace and mobile companion app.
- Compliance certification or legal-compliance guarantee.

## 11. Validation requirements

The product remains pre-PMF. Validate with target users through interviews, observed workflows, concierge handoffs and paid design pilots. Do not treat this specification as evidence of demand.
