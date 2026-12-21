# Open Tuck — Current Project Handoff

**Last updated:** 2026-12-21  
**Canonical handoff:** This file is the first read for every new Open Tuck assistant/coding-agent session. Follow docs/HANDOFF_PROTOCOL.md.

## Product objective — founder-approved direction

Open Tuck is a **workspace-first, orchestration-native governed AI workspace**.

**Product promise:** One workspace. Every AI assistant. Shared project context. Coordinated work. Visible privacy controls.

The workspace owns the project, its knowledge, decisions, tasks, permissions, history and evidence. Providers/agents are replaceable execution systems.

Read first:
- Governing product vision: docs/GOVERNING_PRODUCT_VISION_v1.1.pdf
- Product direction: docs/PRODUCT_VISION.md
- Product decision: docs/ADR_D-011_WORKSPACE_FIRST_PRODUCT_DIRECTION.md
- Architecture direction: docs/ADR_D-010_DUAL_MODE_CORE.md
- Decisions: docs/DECISIONS.md

Six pillars:
1. Unified AI workspace and common chat with explicitly supported provider connections.
2. Persistent projects and three context scopes: personal, project and task.
3. Agent orchestration: configurable per-project roles, @/slash assignment, dependencies and parallel independent work.
4. Continuity and accountability: versioned checkpoints, artifact references, verification and Agent Activity Records.
5. Trust/privacy/security: policy-controlled outbound path, PII/secret masking and block/ask/quarantine, sourced provider privacy metadata, audit evidence.
6. Governed ecosystem: provider APIs/OAuth where supported, MCP, plugins/connectors, IDE agents, files, local models, self-hosted models and user-configured personal models.

**Operating model:** Workspace-first, orchestration-native. Direct chat must provide immediate value; orchestration is native but not mandatory for basic use.

## Model connection requirements

Personal models are first-class assistant options. Support locally running models, self-hosted endpoints and user-configured/fine-tuned models where a compatible integration exists. Clearly distinguish local/offline execution from a remotely hosted endpoint. Show the model/runtime identity, endpoint location, data path, capabilities and known context limits; mark unknown properties “Not verified”. Offline claims require evidence that inference and required supporting functions do not depend on network access. Personal model connections remain subject to the same context scopes, policy checks and audit boundaries as other connected assistants.

## Non-negotiable truth and safety boundaries

- Provider OAuth/account login, API keys, MCP, plugins, IDE agents, local runtimes, offline models, self-hosted endpoints and user-configured personal models are distinct connection types with different entitlements and capabilities. Personal models are first-class assistant connections. Distinguish on-device, genuinely offline, user/organisation-hosted and third-party hosted inference; disclose network/data paths and capability limits, and label unknowns “Not verified”. Consumer web login does not automatically grant API access or consumer subscription use through Open Tuck.
- Do not infer provider training or retention behaviour from brand or plan alone. Show source, verification date and confidence; use “Not verified” where unknown.
- Open Tuck governs only data routed through its controlled integration path. Direct provider prompts/uploads and unconnected integrations may bypass it. No universal DLP claim.
- Start with user-directed agent assignment and handoff. No silent failover, quota bypass, hidden session cloning or guaranteed provider availability.
- Parallelise independent work with explicit dependencies, ownership and artifact conflict controls.
- Personal context is private by default. Project context is project-scoped. Task context is minimum necessary and explicitly authorised. No automatic cross-project access.
- Structured records, explicit permissions and provenance are authoritative; semantic search never grants access.
- Do not hardcode ChatGPT as planner, Gemini as creative or Antigravity as developer. Agent roles are configurable per project and depend on actual capability.

## Architecture invariants

- Dual-Mode Core: genuine Local-Only Mode (SQLite + FTS5, localhost 127.0.0.1:3141, MCP stdio, no mandatory cloud dependency) and explicitly hosted/authenticated Remote Mode.
- Six locked MCP IDs unchanged: vouch_list_scopes, vouch_recall, vouch_save, vouch_checkpoint, vouch_resume, vouch_flag_status.
- Every provider-bound request routed through Open Tuck passes through the single dispatchThroughPolicyEngine(request) chokepoint.
- Inspect full assembled outbound payload, including prompts, retrieved context and extracted files.
- ASK pauses; hard BLOCK cannot be overridden; scanner/policy failure fails closed or quarantines.
- Deny-by-default user/project isolation.
- Immutable checkpoint versions; separate concurrency leases; stale writes rejected.
- Append-only/hash-chained audit; no raw blocked secrets.
- Destructive purge is never agent-callable through MCP.
- No public endpoint by weakening the Local-Only loopback guard.

## Current active GitHub work

- PR #8 — ADR D-010 Dual-Mode Core and handoff protocol: https://github.com/samarth-m-lab/open-tuck/pull/8 (draft; unmerged).
- PR #9 — trusted principal and project-scope authorisation foundation: https://github.com/samarth-m-lab/open-tuck/pull/9 (draft; unmerged).
- PR #10 — ADR D-011 and expanded product vision: https://github.com/samarth-m-lab/open-tuck/pull/10 (draft, unmerged, stacked on PR #9). Branch: docs/founder-expanded-workspace-vision.
- PR #9's prior checkpoint reports successful CI on intermediate commits, but the final malformed-principal test and later documentation changes were not verified by a reported latest-head CI run. Recheck actual current CI before claiming pass.
- No merge, publish or production deployment is authorised.

## Immediate next task for receiving agent (Antigravity or another coding agent)

1. Independently inspect GitHub: default branch, open PRs, branch heads, latest commits, working tree if using a local clone, and CI on the exact current heads.
2. Read this file, docs/HANDOFF_PROTOCOL.md, docs/PRODUCT_VISION.md, ADR D-011, ADR D-010, docs/DECISIONS.md, then the existing PRODUCT_SPEC.md, ARCHITECTURE.md, IMPLEMENTATION_PLAN_V0_1.md and FUTURE_MULTI_MODEL_COLLABORATION.md.
3. Produce a conflict/gap matrix: existing locked v0.1 contract vs founder-approved expanded product direction. Do not silently rewrite locked specs or assume every feature is approved for immediate implementation.
4. Propose a staged target architecture and migration plan covering provider connection adapters, chat/workspace, project/context/task data model, agent orchestration, task dependency/concurrency, trust/privacy metadata and policy enforcement.
5. Map every provider execution route to the single policy chokepoint; identify any integration that cannot be governed by it and label the boundary.
6. Keep the existing PR A principal/scope foundation bounded and reviewable. Do not fold the entire workspace product into PR A.
7. Create no implementation PR for chat/orchestration until the gap matrix and architecture proposal are reviewed. No merge/deploy/publish without founder approval.

## Governing product vision v1.1

- `docs/GOVERNING_PRODUCT_VISION_v1.1.pdf` is the founder-approved governing PDF.
- `docs/PRODUCT_VISION.md` is the searchable companion text. Both must remain aligned.
- Open Tuck is the sole product identity. OpenVouch is an earlier name, not a separate product or subsystem. Reuse useful concepts only where they fit the Open Tuck vision.
- Personal, local, offline and self-hosted models are first-class assistant connection types, subject to truthful capability, network and data-path disclosures.

## Product vision handoff packet

- Task packet: docs/handoffs/2026-12-21-founder-expanded-workspace-vision.md
- Documentation PR: https://github.com/samarth-m-lab/open-tuck/pull/10 (draft; no runtime code changed).
- Receiving agent must inspect GitHub, produce the product/spec conflict matrix and staged architecture proposal, and make no runtime changes until founder review.

## Current engineering workstream

**PR A — Trusted principal and project-scope authorization foundation**
- Branch: feat/pr-a-principal-scope-authorization
- Base: feat/dual-mode-core-adr-d010 (stacked on PR #8)
- Draft PR #9 remains unmerged.
- Implemented Principal model, trusted local principal seam, scope checks and API tests.
- Latest CI and Vercel evidence must be rechecked against current branch head. Previous intermediate CI passes do not establish latest-head verification.
- No remote authentication, OAuth, remote MCP or hosted DB is implemented in PR A.

## Engineering rules

- Inspect before editing. Small, reviewable PRs. Tests with each behaviour change.
- Report exact files, commands and outputs. Never claim tests passed unless run on the exact relevant commit.
- Do not weaken existing security boundaries to make integrations easier.
- Do not silently alter locked specs. Propose changes through versioned ADRs.
- No merge, publish, production deployment or destructive operation without explicit founder approval.
- No credentials, API keys, tokens, raw secrets or customer data in handoff docs.
