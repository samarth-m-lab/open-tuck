# Antigravity Execution Runbook — 4 January Release

**Purpose:** Antigravity should spend its available quota building and verifying a real hosted Open Tuck product, not rediscovering requirements.  
**Start:** 27 December 2026. **Release candidate:** 3 January 2027.  
**Read first:** `HANDOFF_v2_COMPLETE.md`, Governing Vision v1.1, locked Master Specification v1.0, ADR-001, ADR-002, existing architecture, threat model, UX spec and implementation plan.

## 1. First-session protocol

Before editing:
1. Inspect `git status`, current branch, recent commits, open PRs, CI and repository tree.
2. Inspect package scripts/dependencies, current local TypeScript implementation, tests and static Vercel demo.
3. Inspect live domain/deployment configuration and environment variable names without printing values.
4. Run baseline install/build/tests and record exact commands/results.
5. Create implemented-and-verified / implemented-unverified / mock-only / missing / broken matrix.
6. Read approved ADR decisions. If ADR-001/002 are not approved, do not implement contract-changing parts; present exact decisions for founder approval.
7. Create a dependency-ordered PR plan and begin Sprint 1 after approval. Do not repeat vision discovery.

## 2. Build sequence

### Sprint 1 — hosted foundation, identity, isolation, Shield
- Create hosted app shell and environment separation.
- Implement selected auth, tenant membership and server-side scope authorisation.
- Implement PostgreSQL migrations/RLS and shared service interfaces; preserve local SQLite adapter.
- Implement policy dispatch service, inbound untrusted-content inspection, credential vault and audit chain.
- Add security tests before connecting live providers.
- Deliver deploy preview and evidence report.

### Sprint 2 — workspace and provider execution
- Implement project dashboard, persistent conversations/messages, memory and file ingestion.
- Implement Gemini/OpenAI/local adapters behind provider registry and policy chokepoint.
- Implement credential lifecycle, provider health/capability display and Privacy Passport.
- Add usage/cost capture where available and budget gate.
- Deliver real chat flows and provider integration tests.

### Sprint 3 — orchestration, continuity, Git and MCP
- Implement tasks, role assignment, dependencies, bounded parallel work, execution isolation and artifact ownership.
- Implement pause/cancel/resume, timeout and idempotent retry.
- Implement immutable checkpoint/lease service and stale-write 409.
- Implement Git branch/commit/test evidence references.
- Expose six exact MCP tools over hosted Streamable HTTP and local stdio.
- Test Antigravity remote MCP connection and full pull/implement/checkpoint loop.

### Sprint 4 — operational UX and release hardening
- Implement usage centre, credential/connection centre, agent command centre, notifications, command palette and authorised global search.
- Implement Local-Only/Remote mode indicators, diagnostics, data export/deletion/retention controls.
- Finish mobile-browser, accessibility, health/monitoring, backup/restore and recovery checks.
- Fix defects discovered across the product; no cosmetic-only completion.

## 3. Required automated E2E acceptance harness

Create repeatable automated tests with synthetic fixtures. Tests must run in CI where feasible and locally via documented command. The exact framework may follow repository conventions, but the cases below are mandatory.

| ID | Scenario | Expected pass condition |
|---|---|---|
| E2E-01 | Cross-user/tenant/project/task access attempt with spoofed IDs | Denied server-side; zero foreign data returned; denial audited without leaking existence |
| E2E-02 | Full outbound payload contains a test secret/PII in prompt, memory, checkpoint and extracted file | Each location detected; redaction happens before dispatch; raw secret absent from DB/log/audit |
| E2E-03 | Hard BLOCK and scanner timeout/error | BLOCK yields zero provider calls; scanner failure fails closed/quarantines; no fallback-to-allow |
| E2E-04 | ASK/JIT and Tier 2 auto-redact | ASK pauses until explicit approval; auto-redact changes actual sent payload and displays diff |
| E2E-05 | Checkpoint race, stale version and duplicate retry | Immutable versions; lease separate; stale write returns 409; idempotent retry creates no duplicate |
| E2E-06 | MCP auth, expiry, revocation, wrong origin and cross-scope calls | Invalid request denied; valid scoped request works over Streamable HTTP and stdio |
| E2E-07 | Credential lifecycle and leakage | Connect/test/revoke works; credentials encrypted; absent from browser bundle, logs, telemetry and audit |
| E2E-08 | Budget/rate limit/provider failure/cancel | Threshold pauses/blocks as configured; provider failure visible; no silent failover; cancellation state truthful |
| E2E-09 | Malicious PDF/tool/provider output and file abuse | Size/type/archive checks; unsafe content quarantined/marked untrusted; no automatic tool execution |
| E2E-10 | Audit tamper, backup/restore, restart and deployment | Tamper detected; restored state reconciles; migrations/rollback tested; health checks and persistent data verified |

Also retain original seven release gates from v0.1: zero-bypass, ASK-before-dispatch, full payload inspection, project isolation, cloud warning, verified continuity and honest hash-chained ledger.

## 4. Three-assistant manual acceptance run

Use synthetic non-sensitive project data:
1. Gemini API adapter receives authorised research task and produces proposal/checkpoint.
2. ChatGPT API adapter independently reviews proposal and saves findings/checkpoint.
3. Founder explicitly approves handoff; Antigravity connects through hosted Streamable HTTP MCP, retrieves authorised packet, edits assigned Git branch, runs tests and writes commit SHA/evidence back.
4. Gemini or ChatGPT independently verifies actual diff and evidence.
5. Founder accepts/rejects; export and independently verify SHA-256 evidence report.

Record client/API versions, connection types, timestamps, task IDs, checkpoint versions, branch/commit, test output and any unsupported capability. Do not stage fake provider activity.

## 5. Release checklist

- [ ] Auth and server-side tenant/project/task authorisation verified.
- [ ] Postgres RLS and application authorisation tests pass.
- [ ] Local SQLite mode still runs without cloud credentials/services.
- [ ] One outbound provider chokepoint proof passes.
- [ ] Inbound/untrusted content controls work and are accurately described.
- [ ] Gemini and OpenAI API connections tested with separate credentials.
- [ ] Antigravity hosted Streamable HTTP MCP tested on actual client version.
- [ ] Six MCP tool identifiers unchanged; no purge tool.
- [ ] Credential lifecycle and budget controls work.
- [ ] Tasks, dependencies, parallel isolation and conflict detection work.
- [ ] Checkpoints immutable; lease race/stale write returns 409.
- [ ] Git evidence and independent review recorded.
- [ ] File ingestion, malware/quarantine and injection tests pass.
- [ ] Usage, rate limit, cancellation and failure handling work.
- [ ] Export/deletion/retention and backup/restore exercised.
- [ ] Desktop/mobile, accessibility, health, logs and monitoring checked.
- [ ] All E2E-01…10 pass with evidence.
- [ ] No unresolved critical/high security issue.
- [ ] Release report and rollback plan delivered.
- [ ] Founder explicitly approves production deployment.

## 6. Reporting format after each sprint

Report:
- Delivered features and exact PR/commit.
- Commands executed and pass/fail output.
- Security/adversarial test evidence.
- Deployed preview URL and environment (never include secrets).
- Known defects and severity.
- Unverified integrations/claims.
- Migration/rollback implications.
- Next sprint blockers and founder decisions required.

Never say “done”, “secure”, “connected” or “tested” without observable evidence. Never merge/deploy/publish or change production configuration without founder approval.
