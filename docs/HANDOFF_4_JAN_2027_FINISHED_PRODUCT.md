# Open Tuck — 4 January 2027 Finished-Product Handoff

**Target:** A functional, authenticated, hosted Open Tuck workspace at https://opentuck.com, ready for founder-led end-to-end testing with Gemini, ChatGPT and Antigravity before 4 January 2027.  
**Handoff branch:** `handoff/4-jan-multimodel-readiness`  
**Governing product authority:** `docs/GOVERNING_PRODUCT_VISION_v1.1.pdf` and `docs/PRODUCT_VISION.md`.  
**Technical authority:** Locked Master Specification v1.0, existing contracts and approved ADRs.  
**Status:** Execution handoff. It does not itself approve merges, production deployment, destructive actions or changes to locked invariants.

## 1. Outcome — build the product, not the mockup

The supplied “Open Tuck — Governed AI Workspace” HTML is a visual/product interaction reference. Reuse and improve its design language and interaction patterns, but do not mistake the mockup or the existing zero-server Vercel demo for a working product.

The destination is the governing v1.1 vision: **one workspace, every supported AI assistant; shared project context; coordinated work; visible privacy controls.** The workspace owns project state (goals, knowledge, decisions, tasks, permissions, history, artifacts and evidence). Providers and agents are replaceable execution systems.

Deliver a coherent, usable hosted product at `opentuck.com`, not a collection of disconnected demos. Aim for the complete experience described below. Do not narrow the objective merely because it is ambitious. If a capability cannot be completed safely by the deadline, report the exact blocker and leave a truthful, useful implementation—not a fake toggle or unverified claim.

## 2. Required product experience

### 2.1 Unified workspace
- Authenticated web application with responsive desktop and mobile-browser layouts.
- Persistent conversations, project-aware context, provider/model selector and clear connection/availability state.
- Direct chat with a connected assistant must be useful independently of orchestration.
- Show provider-specific capabilities, tools, file handling, limitations and connection type honestly.
- Support provider API/OAuth where actually available, MCP servers, plugins/connectors, IDE/coding agents, local runtimes, self-hosted endpoints and user-configured personal models through explicit integration contracts.
- Never imply that a consumer web login or subscription automatically grants API access or entitlements.

### 2.2 Persistent projects and context
- Project dashboard and project spaces containing goals, instructions, files, decisions, tasks, conversations, outputs and history.
- Separate personal, project and task scopes.
- Project membership and permissions enforced server-side; caller-supplied project IDs are never authority.
- Users can inspect, correct and delete stored context under disclosed retention/security rules.
- Retrieval relevance never grants permission. Every read and write is authorised.

### 2.3 Agent orchestration
- User-directed assignment using `@agent` and/or slash-command interactions.
- Configurable per-project roles (architect, developer, reviewer, researcher, creative, tester, coordinator, etc.); roles are not hardcoded to provider brands.
- Explicit task owner, purpose, authorised context, expected artifact, dependencies, status and completion criteria.
- Independent tasks may run in parallel with artifact isolation, ownership, versioning and conflict detection.
- Begin with explicit user-directed handoff. Automated reassignment, if proposed, must remain later, policy-controlled and user-authorised.
- No autonomous hidden provider-to-provider handoff or uncontrolled parallel writes.

### 2.4 Continuity and accountability
- Immutable, versioned checkpoints that preserve explicit work state—not hidden provider sessions.
- Packets should include goal, requirements, locked decisions, completed work, open steps, artifact references, branch/commit, test evidence and next action.
- Record performing agent/provider, authorised context references and versions, output artifacts, verification evidence, unresolved issues, next owner and approvals.
- Receiving agent independently inspects artifacts and verifies checkpoint state.
- Concurrency leases remain separate from immutable packet versions; stale writes are rejected.

### 2.5 Tuck Shield and policy control
- Every provider-bound request routed through Open Tuck passes through exactly one `dispatchThroughPolicyEngine(request)` outbound chokepoint.
- Inspect the complete assembled payload: user prompt, retrieved context, checkpoint material and extracted file content.
- Detect credentials/secrets, PII and configured sensitive data; support ALLOW, ASK, REDACT and BLOCK, plus quarantine where appropriate.
- ASK pauses before dispatch and shows what/where/how; dispatch occurs only after explicit approval.
- Hard BLOCK is non-overridable. Scanner/policy failure fails closed or quarantines.
- Apply controls to memory writes and retrieval as well as outbound requests.
- No raw blocked secrets in logs, audit records, error messages or snapshots.
- Clearly disclose that direct prompts/uploads outside Open Tuck's controlled integration path are outside its inspection and audit boundary. Do not claim universal DLP.

### 2.6 Provider Privacy Passport
For each connection, show:
- Connection type (OAuth/account authorisation, API key, MCP, plugin, IDE/coding agent, local runtime, self-hosted or user-configured endpoint).
- Model/runtime identity, endpoint location, data path, network requirements, tool/function support and known context limits.
- Applicable training/model-improvement and retention/deletion terms, source, verification date and confidence.
- Verified official links to relevant provider privacy/data-control settings.
- Unknown or unverified properties must say **Not verified**. Never infer privacy behaviour from provider brand or plan label.

### 2.7 Personal models and execution modes
Treat personal models as first-class connections. Distinguish:
1. Local model running on the user's device.
2. Genuinely offline inference with no network dependency.
3. Self-hosted model on user/organisation-controlled infrastructure.
4. Remote third-party hosted model.

Do not call an installed local UI/runtime “offline” unless inference and required supporting functions work without network access. Disclose what leaves the device.

### 2.8 Evidence and settings
- Append-only, SHA-256 hash-chained evidence log with verification/reconciliation.
- Attribute task, provider, scope, authorised context, artifact/version, policy decisions and execution outcome.
- Exportable evidence report with exact scope/date range and reconciled totals.
- Settings for connections, project permissions, privacy, data retention and mode.
- Destructive purge is never an agent-callable MCP tool.

## 3. Hosted and local modes — architecture work required

The target website must be a real hosted Remote Mode with authentication and durable shared state. Preserve genuine Local-Only Mode with no mandatory cloud dependency. Do not silently replace the locked local architecture.

The current local v0.1 contract is local-first TypeScript, SQLite/FTS5, localhost UI at 127.0.0.1:3141 and MCP stdio. Hosted Remote Mode needs authenticated remote access, durable shared storage and tenant/project isolation. Treat this as a separately documented deployment profile and raise versioned ADRs for any material storage, transport, identity, API or security changes.

Engineering agent must:
1. Inspect the current repo, existing demo, Vercel project/deployment, package scripts, tests, environment configuration and current architecture before proposing changes.
2. Produce a concise architecture decision comparing viable hosted persistence and remote MCP transport options, including operational cost, deployment constraints, security, portability and local-mode compatibility.
3. Prefer the simplest robust design that can be delivered and tested by the deadline. Do not assume serverless SQLite is durable/shared across instances.
4. Keep policy evaluation and provider dispatch in shared application services; local and remote transports must not create alternate outbound paths.
5. Enforce identity, tenant, project and task permissions server-side, deny by default.
6. Keep secrets server-side; never expose provider keys in browser bundles, logs or client-readable database rows.
7. Add migrations, backup/recovery and operational health checks.
8. Document local/remote data paths and boundaries clearly in UI and docs.
9. Stop and request founder decision if a locked invariant must change; do not silently weaken it.

## 4. Three-assistant end-to-end acceptance scenario

The deadline demonstration must use one real Open Tuck project and real supported integrations—not a staged screenshot.

Suggested user-directed workflow:
1. Create/select a test project with synthetic, non-sensitive material.
2. Connect Gemini, ChatGPT and Antigravity using the integration method actually supported by each client/provider. Show connection type and capability accurately.
3. Assign Gemini a research/architecture task. It receives only the authorised project/task context and saves a structured output plus checkpoint.
4. Assign ChatGPT as independent reviewer. It retrieves the authorised checkpoint, reviews the artifact, records findings and saves its own checkpoint.
5. Assign Antigravity as implementation agent. It retrieves the authorised task packet, inspects repository state, implements the agreed work, runs tests and records branch/commit plus evidence.
6. Assign ChatGPT or Gemini as independent verification agent. It inspects the actual diff and test evidence, identifies unresolved issues and records the review.
7. Founder reviews the output and decides whether to accept it. No agent self-approves production deployment.
8. Evidence log reconciles the full Open Tuck-routed workflow: who did what, which context was authorised, destination, policy result, artifact/version and verification status.

This is user-directed multi-agent collaboration. Do not claim autonomous orchestration unless it is actually implemented, tested and explicitly enabled. Do not claim Open Tuck inspects direct assistant conversations that bypass its integration path.

## 5. Required integration matrix

Create and maintain a live compatibility matrix for Gemini, ChatGPT and Antigravity:
- Exact client/product and supported version tested.
- Connection method: native MCP remote transport, local MCP bridge, API adapter, IDE integration or other verified method.
- Authentication and account/API requirements.
- Read/write tools and capabilities actually available.
- File handling, context limits and known restrictions.
- Network/data path and privacy source.
- Last verified date, test evidence and confidence.
- Unsupported/unknown capability explicitly marked.

Do not assume all three clients support identical MCP transports or that a consumer subscription provides API access. If a client cannot directly connect to a remote MCP endpoint, implement and document a supported bridge/adapter only if secure and practical; otherwise report the limitation and demonstrate the closest truthful supported workflow. Never fake a successful connection.

## 6. Delivery plan and deadline

**Preparation window (22–26 December):** use the time before Antigravity is available to remove ambiguity and prepare high-leverage work.
- Audit repository and current live deployment; inventory what works, what is mock-only, what is missing and what is broken.
- Reconcile the mockup, governing v1.1 vision, locked v1.0 master spec and current implementation. Create a conflict register.
- Draft required ADRs for Remote Mode, persistence, authentication/tenant isolation, remote MCP/integration strategy and deployment.
- Define data model, service boundaries, API contracts, threat model and migration/rollback strategy.
- Build provider/client compatibility matrix from verified documentation and reproducible tests.
- Prepare end-to-end test fixtures, adversarial security cases and acceptance checklist.
- Prepare small, independently reviewable PR slices and CI gates. Do not spend the first AG session rediscovering requirements.

**Implementation window (27–30 December):**
- Build hosted foundation: authentication, durable persistence, tenant/project authorisation, migrations and deployment health.
- Build unified workspace, project/context primitives and provider connection framework.
- Implement remote integration path(s) and ensure all provider-bound operations use the policy chokepoint.
- Build task assignment, checkpoint/handoff, artifact/version and evidence services.
- Keep local mode working; add regression coverage.

**Integration and product completion (31 December–2 January):**
- Complete the Gemini, ChatGPT and Antigravity integration paths that are genuinely supported.
- Complete workspace UI flows, privacy passport, Shield/JIT, evidence and settings.
- Run end-to-end three-assistant scenario; fix defects found rather than merely documenting them.
- Run security, isolation, concurrency, recovery, responsive and accessibility checks.
- Verify the deployed production candidate on the actual domain.

**Release verification (3 January, latest):**
- Freeze feature work; fix only release-blocking defects.
- Run clean-install, migration, smoke, regression, adversarial, integration and deployment checks.
- Verify all claims against observable behaviour.
- Produce release report: shipped, partially shipped, not shipped, known risks, test evidence, commit/PR links and rollback plan.
- Present production deployment for founder approval. No merge, deploy, publish, destructive data operation or production configuration change without explicit founder approval.

The target is a finished and testable product **before 4 January**, not a handoff on 4 January.

## 7. Definition of done

The product is not done merely because the homepage loads or the UI resembles the HTML.

### Product
- User can sign in, create/select projects, manage scoped context and use persistent conversations.
- User can connect supported assistants and see accurate connection/capability status.
- User can assign tasks, transfer explicit checkpoints and inspect artifacts/evidence.
- At least the three-assistant scenario is demonstrated through real supported integration paths, with limitations disclosed.
- Privacy passport shows evidence-based status; unknown values are not guessed.
- Desktop and mobile-browser flows are usable.

### Security
- Zero-bypass tests prove all Open Tuck-routed provider calls use the policy chokepoint.
- Complete payload inspection covers prompts, retrieved memory, checkpoints and extracted files.
- ASK pauses; BLOCK causes zero outbound dispatch; scanner failure fails closed/quarantines.
- Cross-user, cross-tenant and cross-project access tests return no unauthorised data.
- Stale checkpoint writes are rejected; immutable versions and lease behaviour are tested.
- Audit chain detects tampering and contains no raw blocked secrets.
- No provider key or sensitive server configuration leaks to client bundles or logs.

### Reliability and operations
- Durable persistence verified across deploy/restart/instances as applicable.
- Migration, backup and recovery procedure documented and exercised.
- CI, type checks, lint, unit, integration, adversarial and build tests pass.
- Production domain, TLS, health checks, error handling and monitoring verified.
- No critical/high unresolved security issue; all remaining limitations documented.

### Evidence
For every acceptance claim, provide the exact test/command, result, commit/PR and environment. Never state a test passed unless it was actually run.

## 8. Engineering work ethic — mandatory

- Inspect before editing. Understand current implementation and preserve working behaviour.
- Do not stop at the first discovered issue: record it, assess impact, fix it within scope and add regression coverage.
- Do not perform a cosmetic-only implementation of a functional requirement.
- Do not weaken tests, policy rules or security controls to get green CI.
- Do not invent provider capabilities, privacy claims, test results or deployment status.
- Use short-lived branches, small PRs, clear commits and incremental deploy previews.
- Run format, lint, typecheck, unit, integration, security/adversarial and build checks as applicable.
- Review actual diffs, generated files, dependency changes, secrets and migration effects.
- Keep documentation, UI claims and implementation aligned.
- Surface blockers early with evidence and a proposed resolution. Bring architectural conflicts to the founder as ADRs.
- Do not merge, deploy, publish, delete data or change production configuration without explicit founder approval.
- Heavy implementation work is acceptable. Avoid unnecessary scope reduction, but sequence dependencies and protect the release gates.

## 9. First Antigravity session — required order

1. Read this handoff, `docs/GOVERNING_PRODUCT_VISION_v1.1.pdf`, `docs/PRODUCT_VISION.md`, locked Master Specification v1.0, `docs/IMPLEMENTATION_PLAN_V0_1.md`, `docs/THREAT_MODEL.md`, `docs/DECISIONS.md` and relevant UX/architecture docs.
2. Inspect current branch, working tree, recent commits, open PRs, CI, Vercel project and live domain. Report exact baseline.
3. Inspect the supplied Governed AI Workspace HTML and use it as a design reference, not as proof of functionality.
4. Create a capability/status matrix: implemented and verified / implemented but unverified / mock-only / missing / broken.
5. Present architecture ADR proposals and integration compatibility findings before making changes that alter locked contracts.
6. Convert this plan into sequenced PRs with owners, dependencies, acceptance criteria and test commands.
7. Start implementation immediately after founder approval of material ADRs. Do not spend the quota on repeated high-level brainstorming.

## 10. Explicit non-promises

Do not claim:
- interception of every prompt/upload outside Open Tuck;
- provider quota bypass, guaranteed availability or hidden session restoration;
- automatic consumer-subscription entitlement through API connections;
- identical capabilities across providers;
- privacy settings or retention terms that have not been verified;
- compliance certification or guaranteed regulatory compliance;
- autonomous agent execution where the workflow is actually user-directed;
- production readiness without the acceptance evidence above.

**North star:** Open Tuck should feel like the place where the user's work lives and where supported assistants come to work on it—while the user retains control of context, permissions, decisions and evidence.


## 11. Multi-assistant integration architecture — 4 January target

This section refines the integration strategy for the three-assistant demonstration. It is an implementation proposal subject to compatibility testing and, where it changes a locked contract, a founder-approved ADR.

### 11.1 Gemini and ChatGPT — API-native workers
- Implement server-side ProviderAdapters for Google Gemini (AI Studio API and/or Vertex AI, selected by the user/configuration) and OpenAI API (Responses API; Chat Completions only where needed for compatibility).
- Require separately configured API credentials. A consumer Gemini or ChatGPT web login/subscription does not confer API access or billing entitlement.
- Store credentials in a server-side secrets facility or encrypted credential store; never return provider keys to browser code or log them.
- Every API-bound request must be assembled and inspected by `dispatchThroughPolicyEngine(request)`, including prompt, authorised project/task memory, checkpoint context and extracted file text.
- Privacy Passport values are connection- and account-specific. OpenAI's current API documentation says API data is not used for training by default unless the customer opts in; abuse-monitoring logs may retain content for up to 30 days by default. Responses API application-state retention depends on endpoint settings and features (including `store` and ZDR eligibility). Do not collapse these into a blanket “30-day retention” claim; display endpoint-specific verified facts and date/source.
- Gemini data-use/training and retention claims must be verified against the exact AI Studio or Vertex AI product, billing tier, region and current official terms. Until verified, show **Not verified**. Do not assume a paid/free tier rule from a generic provider label.

### 11.2 Antigravity — MCP-native coding agent
- **Primary 4 January path:** expose the six locked MCP tools through both hosted Remote Mode Streamable HTTP and Local-Only Mode stdio. Preserve the existing public identifiers exactly: `vouch_list_scopes`, `vouch_recall`, `vouch_save`, `vouch_checkpoint`, `vouch_resume`, `vouch_flag_status`. Short names in UI copy do not rename the API.
- Antigravity's current official MCP documentation describes local stdio and remote Streamable HTTP, with `serverUrl` (or `url`) for remote endpoints; legacy HTTP+SSE configuration is unsupported. The CLI can configure remote MCP servers with `agy mcp add`. Verify the exact Antigravity App/CLI version and authentication flow during preflight.
- Hosted MCP endpoint must use HTTPS, authenticate every request, derive user/tenant/project authority from verified credentials, validate Origin where applicable, enforce scope permissions server-side and rate-limit abusive clients. Bearer tokens must be scoped, revocable, stored safely and never placed in source control or client-visible logs. Prefer supported OAuth where the client flow and deployment support it; do not hardcode speculative callback URLs.
- Antigravity pulls only the minimum authorised task context, inspects the repository, makes changes in an explicitly assigned workspace/branch, runs tests and writes back artifact references, branch, commit SHA, test evidence and unresolved issues through authorised checkpoint/save operations.
- MCP calls from Antigravity into Open Tuck are inbound tool requests, not Open Tuck outbound model-provider dispatches. They must pass authentication, authorisation, input/output policy and audit controls. Any separate Open Tuck-initiated model/API call still passes through the single outbound policy chokepoint.
- **Optional local direct trigger:** evaluate a local companion that invokes the officially documented `agy -p` headless mode and `--output-format stream-json` for local scripting. The CLI uses locally cached credentials after interactive authentication; do not extract, copy, proxy or persist Antigravity OAuth tokens. The local runner must have explicit user approval, narrow filesystem/command permissions, cancellation and visible execution status.
- Do not make an Antigravity SDK/server-side worker a 4 January dependency unless an official, supported SDK, authentication method, licensing/terms and deployment model are independently verified. The local headless CLI is not evidence of a hosted Antigravity SDK.

### 11.3 Local and personal models
- Implement a first-class OpenAI-compatible adapter for supported local/self-hosted endpoints such as Ollama, vLLM or LM Studio where compatibility is verified.
- Clearly distinguish on-device local inference, genuinely offline inference, user/organisation self-hosted inference and remote third-party hosting.
- “Local” does not automatically mean “offline”: verify DNS/network calls, telemetry, model downloads and required supporting services before making an offline claim.
- Local-only inference should not require a hosted Open Tuck service. Remote MCP or cloud features must be visibly identified as such.

### 11.4 Compatibility and privacy verification
Maintain a dated matrix for the exact Gemini, OpenAI and Antigravity client/API versions tested. Record transport, authentication, account/billing requirements, available tools, file support, data path, known limits, official privacy source and confidence. Mark unknown facts **Not verified**. Do not rely on undocumented callback URLs, SDK names, inferred entitlements or screenshots as proof of integration.

## 12. Preflight execution — 22–26 December (before Antigravity returns)

Use Gemini and ChatGPT for architecture challenge/review, documentation, test design and provider research. Preserve Antigravity's weekly quota for implementation and debugging.

### 22 December — architecture and storage decisions
- Audit the actual repository and production demo; create an implemented/verified, unverified, mock-only, missing and broken capability matrix.
- Draft ADR-001: hosted Remote Mode + Local-Only Mode hybrid architecture.
- Draft ADR-002: hosted identity, tenancy, persistence and local SQLite parity.
- Compare managed PostgreSQL with row-level security against alternatives; evaluate the actual hosting platform's runtime/connection constraints. Do not choose Postgres/RLS merely as a slogan—test server-side authorisation and RLS together.
- Design the complete relational model: users, tenants, memberships, projects, scopes, memories, conversations, messages, tasks, task dependencies, artifacts, immutable checkpoints, leases, provider connections, privacy passport evidence and audit events.
- Preserve SQLite/FTS5 local mode with explicit migrations and adapter boundaries.

### 23 December — API, MCP and policy contracts
- Draft ADR-003: remote MCP Streamable HTTP plus local stdio, compatibility and authentication.
- Define exact TypeScript types and JSON schemas for dispatch request/response, policy decisions, provider adapters, task assignments, checkpoint packets and leases.
- Preserve the locked six MCP tool names and access semantics.
- Specify full-payload inspection, ALLOW/ASK/REDACT/BLOCK, quarantine, fail-closed scanner errors and non-overridable BLOCK. Keep the existing JIT tiers consistent with the locked UX: ambient, auto-redact notification, and explicit What/Where/How gate; do not rename these into a new policy model without an ADR.
- Define Privacy Passport schema with source, scope, verification timestamp, confidence and explicit **Not verified** defaults.

### 24 December — infrastructure and secrets readiness
- Select and provision staging infrastructure only after ADR review: durable database, auth, object/file storage if needed, deployment target and observability.
- Configure staging environment variables through the platform's secret manager. Use test/development API keys for Gemini and OpenAI; never paste secrets into chat, docs, GitHub issues or source files.
- Configure GitHub App/token with minimum permissions only if Git evidence automation requires it. Prefer narrowly scoped installation credentials.
- Confirm CI runs typecheck, lint, unit tests, integration tests and adversarial security tests on every PR.
- Verify backup, restore, migration and environment separation.

### 25 December — UI wiring and adversarial test design
- Map every major HTML mockup surface to actual service/API contracts: project navigation, workspace/chat, memory, continuity/checkpoints, agent roles, Shield, evidence and privacy passport.
- Specify the additional project dashboard, task/dependency board, parallel-agent lanes, Git evidence panel and Local/Remote mode indicator.
- Define pass/fail tests for tenant/project isolation, caller-supplied scope spoofing, stale lease HTTP 409, full-payload PII/secret interception, scanner crash/fail-closed, BLOCK zero-dispatch, audit hash tampering, credential leakage and cross-user access.
- Prepare synthetic fixtures only; do not use confidential production data in the demo.

### 26 December — Antigravity sprint pack
- Produce four self-contained implementation sprint briefs with exact repository paths, dependencies, contracts, acceptance criteria and verification commands.
- Include current repo baseline, approved ADRs, known issues, environment variable names (never values), staging URLs and rollback steps.
- Remove open-ended research tasks from the first Antigravity session. Any unresolved architecture question must be explicitly listed with a decision owner.

## 13. Antigravity implementation sprints — 27 December to 3 January

These are vertical slices, not permission to bypass dependencies or release gates. Each sprint ends with a working deploy preview, automated tests, security evidence and a concise handoff. Gemini/ChatGPT can independently review PRs and test evidence to conserve Antigravity quota.

### Sprint 1 — 27–28 December: hosted foundation, identity, isolation and Shield
- Hosted authentication, tenant/project membership and server-side authorisation.
- Durable database schema/migrations and Local SQLite adapter parity boundaries.
- Single policy dispatch service with full assembled-payload inspection and JIT/REDACT/BLOCK behaviour.
- Append-only SHA-256 audit chain.
- Adversarial tests: cross-tenant/project denial, spoofed scope rejection, zero-bypass, scanner failure, BLOCK zero-dispatch, no raw blocked secret persistence.

### Sprint 2 — 28–29 December: workspace, conversations and providers
- Functional project/workspace UI and persistent conversations/messages.
- Personal/project/task memory CRUD with permission enforcement.
- Gemini and OpenAI API adapters plus supported local/self-hosted adapter.
- Provider connection management and evidence-based Privacy Passport.
- End-to-end chat tests proving every provider call uses the policy engine.

### Sprint 3 — 29–30 December: orchestration, continuity, Git and MCP
- Project dashboard, task board, role assignment, task ownership/dependencies and bounded parallel execution.
- Immutable checkpoints and separate leases; stale writes return 409.
- Git branch/commit/artifact/test-evidence references.
- Hosted Streamable HTTP and local stdio MCP transports exposing the six locked tool identifiers.
- Antigravity connects to hosted MCP, retrieves authorised checkpoint, works in Git and records results. Verify on the exact available Antigravity version.

### Sprint 4 — 31 December–1 January: roles, local/remote modes and operational polish
- Configurable project-level agent roles and explicit user-directed handoffs.
- Local-Only versus Remote Mode with truthful data-path/status indicators.
- Diagnostics, connection testing, errors, cancellation, rate limits and operational controls.
- Responsive mobile-browser experience and accessibility pass.
- Local mode regression and no-cloud-dependency test.

### 2–3 January — full dry run and hardening
- Run the exact three-assistant acceptance scenario with synthetic project data.
- Verify Gemini proposal → ChatGPT independent review → Antigravity implementation via MCP → independent verification.
- Confirm Git commit/test evidence and immutable checkpoint chain.
- Export and independently verify the reconciled SHA-256 evidence report.
- Fix failed acceptance tests and release blockers; do not add unverified features at the expense of release stability.
- Produce final shipped/partial/missing matrix, known risks, test logs, commit/PR references and rollback plan. Production deployment remains subject to explicit founder approval.

## 14. Quota protection and execution discipline

- Do not spend Antigravity quota on exploratory research, repeated product-vision debates or routine PR review.
- First Antigravity session starts with repository inspection and the pre-approved sprint pack; it must report baseline before editing.
- Use Gemini/ChatGPT for independent architecture challenge, API documentation research and PR review, but treat their conclusions as proposals until verified against primary documentation and tests.
- No sprint advances with failing required security tests. Do not weaken a test to make CI green.
- Keep changes small enough to review, but do not artificially restrict implementation complexity where a complete solution is required.
- Preserve locked API identifiers, local-mode guarantees, single outbound policy chokepoint, immutable checkpoints, separate leases, fail-closed scanning, append-only evidence and no agent-callable destructive purge.
- If implementation reveals a necessary invariant change, stop that change, prepare a versioned ADR and obtain founder approval.

## 15. Three-assistant acceptance scenario — explicit integration path

1. Founder opens hosted Open Tuck in Remote Mode, selects the synthetic `OPEN TUCK` project and assigns `@researcher` (Gemini API adapter) an architecture task. Open Tuck authorises minimum context, inspects the complete outbound payload and records the policy/evidence event.
2. Gemini returns a structured proposal. Open Tuck stores the artifact and creates a verified immutable checkpoint.
3. Founder explicitly assigns `@reviewer` (ChatGPT API adapter). ChatGPT receives only authorised proposal/checkpoint context, independently reviews it and saves structured findings plus a new checkpoint.
4. Founder approves the implementation handoff. Antigravity connects to the hosted Streamable HTTP MCP endpoint as an authorised project agent, retrieves the task/checkpoint, inspects the Git repository, implements on a branch, runs tests and writes branch, commit SHA, test evidence and unresolved issues back through authorised MCP tools.
5. Gemini or ChatGPT independently inspects the actual artifact/diff and test evidence. It records verification findings; it does not self-approve deployment.
6. Founder reviews and accepts/rejects the result. Export a reconciled SHA-256 evidence report showing each Open Tuck-routed operation, actor/connection, authorised context reference, policy decision, artifact/checkpoint version and verification status.

**Transport and policy distinction:** Gemini/ChatGPT API requests initiated by Open Tuck are outbound provider dispatches and must pass through `dispatchThroughPolicyEngine(request)`. Antigravity's MCP calls into Open Tuck are inbound tool invocations and must pass authentication, authorisation, input/output policy, scope checks and audit logging. If a separate local companion invokes the Antigravity CLI, that execution must be explicitly user-authorised and its data path disclosed; it must not extract or persist the user's Antigravity credentials.
