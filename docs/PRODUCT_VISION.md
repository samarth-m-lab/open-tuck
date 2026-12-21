# Open Tuck — Expanded Founder Product Vision

**Date:** 2026-12-21  
**Status:** Founder-approved product direction; detailed scope and implementation remain subject to ADRs and validation  
**Decision:** Workspace-first, orchestration-native.

## Product promise

**One workspace. Every AI assistant. Shared project context. Coordinated work. Visible privacy controls.**

Open Tuck is a governed AI workspace where people connect supported AI assistants and tools, work in persistent project spaces, assign tasks to specialised agents, preserve work state across providers, and inspect/control data shared through Open Tuck's integrations.

The workspace owns the project, its knowledge, decisions, tasks, permissions, history and evidence. AI providers and agents are replaceable execution systems.

Open Tuck is not merely a chat wrapper, model router, generic memory store, or universal DLP firewall.

## Operating model

**Workspace-first, orchestration-native.** Direct chat with a connected assistant must be useful on its own. Project-level task assignment, parallel execution and cross-agent handoff are native capabilities, not prerequisites for using the product.

## Six product pillars

1. **Unified AI workspace**
   - Common chat interface and persistent conversations.
   - Explicitly supported provider/account/API connections.
   - Provider-specific capabilities, file handling and tools surfaced honestly.
   - Responsive desktop and mobile-browser experience.
   - Do not imply that a consumer subscription login automatically grants API access.

2. **Project and context layer**
   - Persistent project spaces with goals, instructions, files, decisions, tasks and conversation references.
   - Three context scopes: personal, project and task.
   - Task agents receive minimum necessary, explicitly authorised context rather than all user/project memory.
   - Structured records and provenance are authoritative; semantic search may assist retrieval but does not determine permissions.
   - Users can inspect, correct and delete stored memory subject to retention/security requirements.

3. **Agent orchestration**
   - Assign work using @agent and/or slash-command interaction.
   - Configurable per-project agent roles (e.g. architect, developer, reviewer, researcher, creative, tester, coordinator); never hardcode provider-to-role mappings.
   - Parallelise independent tasks; express dependencies and ownership.
   - Track task status, inputs, outputs, artifacts, verification and next owner.
   - Prevent or detect conflicting concurrent edits; use immutable task versions and separate concurrency leases.
   - Start with user-directed assignment and handoff. Any automatic reassignment must be policy-controlled and user-authorised; no silent failover.

4. **Continuity and accountability**
   - Preserve explicit work state, not hidden provider sessions.
   - Checkpoints include goal, requirements, locked decisions, completed work, open steps, artifact references, branch/commit where applicable, test/verification evidence and next action.
   - Record which agent performed each task, what it received, what it produced and what remains unverified.
   - A receiving agent must inspect actual artifacts and independently verify checkpoint state.
   - Provider quotas are not bypassed and availability is never guaranteed.

5. **Trust, privacy and security control plane**
   - One policy-controlled outbound path for every provider request routed through Open Tuck.
   - Inspect assembled payloads, including prompts, retrieved project context and extracted file content, before dispatch.
   - Detect PII, credentials/secrets and configured sensitive data; support mask, ask, block and quarantine actions.
   - Scan writes to memory and retrieval outputs as well as outbound payloads.
   - Provider privacy passport: connection type, account/plan information when reliably known, training/model-improvement terms, retention/deletion terms, source, verification date and confidence.
   - Never infer training/retention behaviour from provider brand or plan label alone. If not verified, show “Not verified” and link to official provider controls/policy.
   - Project and destination-specific policies, explicit permissions, access history and audit evidence.
   - Clearly disclose that direct prompts, uploads or unconnected integrations outside Open Tuck's controlled path are not inspected or governed by Open Tuck.

6. **Integration ecosystem**
   - Supported provider APIs/OAuth connections, MCP servers, plugins/connectors, IDE/coding agents, file sources and local models, self-hosted models and user-configured personal models.
   - Each integration declares capabilities, scopes, data access and requested permissions before activation.
   - Do not claim compatibility until the actual provider/client flow has been verified.
   - Signed skills/catalogue is a future direction, not an MVP dependency.

## Model connection model

Open Tuck treats personal models as first-class assistant connections, not a special-case add-on. Supported configurations may include:
- local models running on the user's device through a compatible runtime;
- self-hosted models exposed through an endpoint controlled by the user or organisation;
- user-configured personal models, including fine-tuned/custom models where a supported runtime/API contract exists;
- cloud-hosted provider models.

The UI must distinguish **offline/local inference** from **self-hosted remote inference**. A model is described as offline only when inference and required supporting functions can run without network access. Each connection declares its endpoint/location, runtime/provider, data path, tool/function support, context limits where known, and whether prompts or artifacts leave the device. Unknown properties are labelled “Not verified”. Local models must still pass through the applicable Open Tuck policy and permission checks when used through Open Tuck.

## Context model

- **Personal context:** user-owned preferences and instructions; private by default. Personal context is distinct from a personal model: the former is user data, the latter is a model/runtime the user chooses to connect.
- **Project context:** project-specific decisions, knowledge, files and history; shared only with authorised project members/agents.
- **Task context:** minimum necessary instructions, references and artifacts granted to a particular task/agent.

Cross-project sharing must be explicit, auditable and policy-checked. An agent assigned to one project does not automatically receive other project or personal context.

## Agent Activity Record

Every task execution should be attributable and reviewable. Record, where available:
- agent/provider identity and connection type;
- project, task and assigned role;
- authorised input context references and version;
- start/end/status and failure/handoff reason;
- output artifact references and version;
- repository branch/commit where applicable;
- verification evidence and unresolved items;
- next owner and user approvals.

Do not store raw blocked secrets in logs or audit records.

## Provider connection truthfulness

Connection types are distinct: provider OAuth/account authorisation, API key, MCP server, plugin/connector, IDE/agent integration, local model/runtime, self-hosted endpoint and user-configured personal model. They provide different capabilities and billing arrangements.

A consumer web login does not automatically provide API access or entitlement to use a paid consumer subscription through Open Tuck. The UI must show exactly what each connection supports, what it costs where known, and what it cannot do.

## Architecture invariants to preserve

- Preserve Local-Only Mode as a genuine mode with no mandatory cloud dependency.
- Preserve Remote Mode as explicitly hosted, authenticated and tenant/project isolated.
- Preserve the six locked MCP tool IDs unless a separately approved compatibility decision changes them.
- Every provider-bound request routed through Open Tuck must pass through the single dispatchThroughPolicyEngine(request) chokepoint.
- Inspect the complete assembled outbound payload.
- ASK pauses before dispatch; hard BLOCK cannot be overridden; policy/scanner failure fails closed or quarantines.
- Deny-by-default project isolation.
- Immutable checkpoint versions; concurrency leases are separate; stale writes are rejected.
- Append-only/hash-chained audit evidence; no raw blocked secrets.
- Destructive purge is never an agent-callable MCP tool.
- No hidden session cloning, quota bypass, guaranteed availability or silent confidential-work failover.

Any architectural change that would weaken these invariants requires an explicit ADR and founder approval.

## Delivery strategy

This is a product direction, not a mandate to implement every pillar at once.

- **Foundation:** keep the current security/principal/scope work reviewable; settle the product/architecture boundaries before implementation broadens.
- **Workspace:** establish project, chat, provider-connection and context primitives.
- **Trust:** implement truthful provider privacy metadata and policy-checked data flows alongside integrations, not as a cosmetic later add-on.
- **Orchestration:** add task assignment, role profiles, dependency-aware parallelism, checkpoints and accountable handoffs.
- **Ecosystem:** expand connectors, personal/local/offline/self-hosted models and skills after permission and execution contracts are proven.

Each release must be validated with real workflows. Do not claim product-market fit, universal privacy protection or provider compatibility without evidence.

## Explicit non-goals / limits

- Not a transparent interceptor of every provider prompt or upload.
- Not a guarantee that any provider will be available or that quotas can be bypassed.
- Not hidden restoration of a provider's internal conversation/session.
- Not automatic access to consumer subscription entitlements via API.
- Not a compliance certification or guarantee of GDPR/DPDP/SOC 2 compliance.
- Not unbounded parallel editing without task ownership, artifact isolation and conflict controls.
