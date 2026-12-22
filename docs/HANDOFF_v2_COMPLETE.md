# Open Tuck — Unified Finished-Product Handoff v2

**Target:** A real, functional hosted product at https://opentuck.com, ready for founder-led testing with Gemini, ChatGPT and Antigravity before 4 January 2027.  
**Governing product authority:** `GOVERNING_PRODUCT_VISION_v1.1.pdf` and `PRODUCT_VISION.md`.  
**Technical authority:** Locked Master Specification v1.0 plus founder-approved, versioned ADRs.  
**Execution branch:** `handoff/4-jan-multimodel-readiness`.

## 1. Delivery mandate

Build the complete Vision v1.1 experience. Do not scope-cut P0 or P1 features simply because they are difficult. The existing HTML is a design reference; the existing Vercel site is a static demo, not the product. The deadline is a finished, deployed, testable product before 4 January—not a prototype or a handoff on that date.

Preserve genuine Local-Only Mode and add authenticated hosted Remote Mode through an explicit versioned deployment profile. Do not silently replace locked local contracts.

## 2. Product scope — all included

1. **Unified workspace:** authenticated responsive web app, persistent conversations, model/provider selection, connection capability/health, project-aware chat, streaming, cancellation and clear errors.
2. **Projects and context:** goals, instructions, files, decisions, tasks, conversations, artifacts and history; personal/project/task scopes; inspect, correct, export and delete controls; server-side membership and permission enforcement.
3. **Agent orchestration:** configurable project roles (architect, researcher, developer, reviewer, verifier, tester, coordinator); `@agent` assignment; explicit task ownership, dependencies, bounded parallel work, artifact isolation and conflict detection.
4. **Continuity:** immutable monotonic checkpoints, separate transactional leases, stale-write 409, resume across supported assistants, artifact references, branch/commit, test evidence, unresolved issues and next owner.
5. **Tuck Shield:** complete assembled-payload outbound inspection; inbound/untrusted-content inspection for retrieved memory, files, tool outputs and provider responses; secret/PII/injection detection; ALLOW/ASK/REDACT/BLOCK/quarantine; hard BLOCK non-overridable; scanner failure fail-closed/quarantine; no raw blocked secrets in logs or evidence.
6. **Provider Privacy Passport:** connection type, identity, endpoint/data path, network needs, capabilities, context limits, training/retention/deletion terms, official source, account/product scope, verification date and confidence. Unknown = “Not verified”.
7. **Personal models:** OpenAI-compatible adapters for verified Ollama, LM Studio, vLLM and other supported endpoints; distinguish on-device, genuinely offline, self-hosted and remote third-party.
8. **Trust Evidence:** append-only SHA-256 hash chain, provenance, policy decisions, actor/context/artifact references, integrity verification and reconciled JSON export.
9. **Cost and usage governance:** provider/project/task usage and estimated cost, token/request counts where available, quota/rate-limit state, configurable warnings and budgets, approval gates for expensive/parallel work; label estimates and unavailable data honestly.
10. **Credential lifecycle:** connect/test/disconnect/rotate/revoke, encrypted server-side BYOK storage, least-privilege scopes, connection health, last success, no browser/localStorage exposure, no secret logging.
11. **Task execution controls:** pause/cancel/resume, timeout, bounded retries, idempotency, safe failure states, owner reassignment by user approval and no silent provider failover.
12. **Execution isolation:** task-scoped workspaces, filesystem/command permissions, artifact ownership, Git branch isolation, branch/commit attribution and conflict detection before accepting changes.
13. **Data lifecycle:** retention policy, user export, deletion/account closure, backup/restore, migration rollback and documented purge authority. Destructive purge is never an agent-callable MCP tool.
14. **Operational UX:** onboarding, project creation, command palette, global authorised search, notification centre, usage centre, connection centre, task/agent command centre, diagnostics, health and responsive mobile-browser experience.
15. **Reliability and security:** rate limits, request validation, replay protection where applicable, safe file ingestion, size/type validation, malware scanning or quarantine, archive traversal protection, monitoring, backups, recovery and adversarial tests.

## 3. Integration architecture

### Gemini — API-native worker
Use official Google GenAI SDK with user-configured AI Studio or Vertex AI credentials. Consumer Gemini login does not grant API entitlement. Verify model, billing, region, data use and retention for the exact product/account. Do not hardcode blanket free/paid privacy claims.

### ChatGPT — API-native worker
Use official OpenAI SDK and API (Responses API preferred; use other endpoints only where required). ChatGPT consumer subscription is not API entitlement. Store BYOK credentials securely. Privacy Passport must distinguish API training defaults, abuse-monitoring retention, endpoint/application-state retention and ZDR eligibility; verify current official terms at implementation time.

### Antigravity — MCP-native builder
Mandatory path: hosted Remote Mode MCP using Streamable HTTP over HTTPS and Local-Only Mode stdio, exposing the six exact locked identifiers:
- `vouch_list_scopes`
- `vouch_recall`
- `vouch_save`
- `vouch_checkpoint`
- `vouch_resume`
- `vouch_flag_status`

No legacy HTTP+SSE. Authenticate every hosted request, derive authority from verified credentials, enforce scopes server-side, validate Origin where applicable and rate-limit. Antigravity pulls minimum authorised context, works in an assigned Git branch/workspace, runs tests and writes artifact refs, branch, commit SHA, test evidence and unresolved issues through authorised tools. Optional local companion may invoke documented `agy -p` headless CLI after explicit user approval; never extract/store Antigravity OAuth tokens. Do not depend on an unverified hosted SDK.

### Local/personal models
Use OpenAI-compatible adapter where endpoint compatibility is verified. “Local” is not automatically “offline”; disclose network dependencies, telemetry and supporting services.

### Policy distinction
Gemini/OpenAI API requests initiated by Open Tuck are outbound model dispatches and must pass through `dispatchThroughPolicyEngine(request)`. Antigravity MCP calls into Open Tuck are inbound tool requests and must pass authentication, authorisation, input/output policy, scope checks and audit. A local companion's execution path must be explicitly authorised and disclosed.

## 4. Non-negotiable engineering locks

- One outbound provider chokepoint: `dispatchThroughPolicyEngine(request)`; no alternate provider-call paths.
- Inspect the full assembled payload: prompt + retrieved context + checkpoint + extracted files + applicable tool/provider content.
- ASK pauses before dispatch; hard BLOCK cannot be overridden; scanner failure fails closed or quarantines.
- Apply controls to memory writes/retrieval and untrusted tool/provider outputs, not only typed prompts.
- Deny-by-default identity, tenant, project and task isolation; caller-supplied IDs are not authority.
- Immutable checkpoint versions; leases stored separately; stale writes rejected with 409.
- Append-only/hash-chained evidence; no raw blocked secrets.
- No agent-callable destructive purge.
- No hidden session cloning, quota bypass, guaranteed availability or silent provider failover.
- Local-Only Mode has no mandatory cloud dependency.
- Never claim universal DLP, compliance certification or provider privacy properties without evidence.

## 5. Architecture and stack direction

The current repository is **not** already a Next.js/Drizzle/Postgres/Railway application. It is a TypeScript local-first package using SQLite/FTS5 and MCP SDK; `vercel.json` currently serves the static `demo/` directory. Do not pretend the suggested hosted stack is already present.

Use the proposed hosted stack in ADR-001 as the target: Next.js App Router + TypeScript + Tailwind; Drizzle StorageAdapter; PostgreSQL with RLS for Remote Mode; SQLite/FTS5 adapter for Local-Only Mode; hosted auth; persistent application/worker runtime and Streamable HTTP MCP endpoint. Railway is the proposed first deployment candidate, with alternatives compared. The stack choice is not effective until the founder approves ADR-001. Keep the local package and existing locked contracts intact while the hosted profile is introduced.

## 6. Delivery sprints

- **Preflight 22–26 Dec:** repo/deployment audit; ADRs; schemas; auth/tenant model; policy/MCP/provider contracts; threat model; compatibility matrix; UI/API mapping; test harness; secrets and staging preparation; four AG sprint briefs.
- **Sprint 1, 27–28 Dec:** hosted identity, tenant/project isolation, storage, policy engine, Shield, audit and adversarial tests.
- **Sprint 2, 28–29 Dec:** workspace, persistent chat, scoped memory, Gemini/OpenAI/local adapters, credential lifecycle and Privacy Passport.
- **Sprint 3, 29–30 Dec:** project/task dashboard, dependencies, roles, bounded parallel work, checkpoints/leases, Git evidence, remote Streamable HTTP + local stdio MCP, Antigravity integration.
- **Sprint 4, 31 Dec–1 Jan:** cost/usage governance, execution controls/isolation, local/remote modes, data lifecycle, diagnostics, notifications, mobile/accessibility and operational UX.
- **2–3 Jan:** full end-to-end dry run, adversarial regression, evidence reconciliation, backup/restore check, production candidate verification and release report. No production deploy without founder approval.

## 7. Three-assistant acceptance scenario

1. User opens hosted Remote Mode, selects synthetic `OPEN TUCK` project and assigns Gemini `@researcher` to produce an architecture proposal. Full outbound payload is policy-checked and evidence recorded.
2. Gemini output is stored as an artifact and immutable checkpoint.
3. User assigns ChatGPT `@reviewer`; it receives only authorised context, independently reviews and records findings/checkpoint.
4. User approves handoff to Antigravity. Antigravity connects to hosted Streamable HTTP MCP, pulls authorised checkpoint, inspects repo, works in assigned branch, runs tests and writes commit SHA/test evidence/unresolved issues back.
5. Gemini or ChatGPT independently verifies actual diff/artifact and test evidence.
6. User decides acceptance. Export and verify the reconciled SHA-256 evidence report.

## 8. Release gates

- All 10 E2E cases in `docs/AG_EXECUTION_RUNBOOK.md` pass.
- Full-payload policy inspection and zero-bypass proof.
- Cross-user/tenant/project/task isolation tests pass.
- Stale lease returns 409; checkpoint immutability and idempotency verified.
- Provider credentials encrypted and never exposed to browser/logs.
- Provider failures are visible; no silent failover.
- File ingestion and untrusted content tests pass.
- Cost controls and task cancellation/retry controls verified.
- Backup/restore and migration rollback exercised.
- Responsive desktop/mobile smoke tests, CI, typecheck, lint, unit/integration/adversarial tests and production-domain health checks pass.
- No unresolved critical/high security issue. Every claim has test evidence, commit/PR and environment.
- Founder approves merge/deployment/production configuration changes.

## 9. Execution discipline

Inspect before editing; preserve working behaviour; fix defects found and add regression tests; use small reviewable PRs; do not weaken tests; review diffs/dependencies/secrets/migrations; report exact evidence; surface blockers early; use Gemini/ChatGPT for independent review and research to protect Antigravity quota. Antigravity's first session must inspect repo, branch, CI and deployment, validate ADRs, then begin Sprint 1—not repeat product discovery.

## 10. Non-promises

No universal interception outside controlled integrations; no provider quota bypass; no hidden session restoration; no automatic consumer-subscription entitlement; no identical provider capabilities; no unverified privacy guarantees; no compliance certification; no autonomous execution claim where handoff is user-directed.

**North star:** Open Tuck is where the user's work lives and supported assistants come to work on it, while the user controls context, permissions, decisions and evidence.
