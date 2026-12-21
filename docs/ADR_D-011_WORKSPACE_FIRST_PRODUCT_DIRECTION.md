# ADR D-011 — Workspace-First, Orchestration-Native Product Direction

**Date:** 2026-12-21  
**Status:** Founder-approved product direction; implementation scope remains gated  
**Decision owner:** Product founder  
**Related:** ADR D-010; Product Vision

## Context

The founder expanded the product direction beyond a context/continuity gateway. The intended product is a unified workspace for using multiple AI assistants, persistent projects, task assignment to specialised agents, cross-agent continuity, privacy/security controls and integrations.

The original continuity wedge remains valuable, but a standalone MCP memory gateway is not the full intended product. A generic multi-model chat wrapper is also insufficient.

## Decision

Adopt **workspace-first, orchestration-native** as the product operating model.

Direct chat with connected assistants must provide immediate value. Persistent projects, shared-but-scoped context, task assignment and agent orchestration are native workspace capabilities. The project and its state belong to Open Tuck; providers/agents are replaceable execution systems.

The six pillars are:
1. Unified AI workspace and common chat.
2. Persistent project and context layer.
3. Agent orchestration with configurable per-project roles and @/slash task assignment.
4. Versioned continuity and agent accountability.
5. Trust/privacy/security control plane.
6. Governed integration ecosystem (provider connections, MCP, plugins, IDE agents, files, local models, self-hosted models and user-configured personal models).

The detailed product requirements and boundaries are in docs/PRODUCT_VISION.md.

## Model connection model

Personal models are first-class assistant connections. This includes local models running on the user's device, self-hosted model endpoints and user-configured or fine-tuned models where supported by a compatible runtime/API. Distinguish offline/local inference from remote self-hosting; do not call a model offline unless inference and required supporting functions work without network access. Declare model/runtime identity, endpoint location, data path, capabilities and known context limits. Mark unknown properties “Not verified”. Personal models remain subject to project/task permissions and the applicable policy engine.

## Context and access model

Use three distinct context scopes:
- Personal context, private by default.
- Project context, shared only with authorised project members/agents.
- Task context, minimum necessary information granted to an assigned agent.

Structured records, explicit permissions and provenance govern retrieval. Semantic search may assist discovery but must not decide access. Cross-project sharing is explicit and auditable.

## Provider connectivity

Provider account OAuth, API keys, MCP servers, plugins/connectors, IDE agents and local models are separate connection types. They have different capabilities and billing/entitlement models. Do not imply that a consumer web login grants API access or consumer subscription entitlement through Open Tuck.

Compatibility must be verified against actual provider/client flows before it is claimed.

## Trust and privacy

Provider privacy information must be represented as sourced, time-stamped and confidence-labelled metadata. Do not infer training or retention terms from provider brand or plan alone. Unknown settings are shown as “Not verified”.

Policy checks apply to data routed through Open Tuck. Direct prompts/uploads and unconnected integrations outside the controlled path remain outside its inspection and audit boundary. No universal DLP claim.

The policy engine remains the single outbound chokepoint. Full assembled payloads must be inspected; ASK pauses; hard BLOCK cannot be overridden; policy/scanner failure fails closed or quarantines.

## Orchestration and continuity

Start with user-directed task assignment and handoff. Agent roles are configurable per project and are not hardcoded to providers. Parallelise independent work with explicit dependencies, task ownership and artifact conflict controls.

Task checkpoints capture explicit work state and evidence, not hidden provider sessions. Any automated reassignment is a separate future capability and must be policy-controlled and user-authorised. No silent failover or quota bypass.

## Invariants and compatibility

This ADR expands the product direction but does not silently remove existing technical/security invariants:
- Dual-Mode Core from D-010: genuine Local-Only Mode and explicitly hosted Remote Mode.
- Six locked MCP tool IDs remain unchanged unless a separately approved compatibility decision changes them.
- Single dispatchThroughPolicyEngine(request) provider-bound chokepoint.
- Deny-by-default scope/project isolation.
- Immutable checkpoint versions and separate concurrency leases.
- Append-only/hash-chained audit; no raw blocked secrets.
- No destructive purge through agent-callable MCP tools.
- No hidden session cloning or guaranteed provider availability.

## Consequences

- D-001's “continuity wedge before platform breadth” is superseded as the complete product strategy. Continuity remains a core pillar and foundational workflow, but the target product is now a broader workspace.
- Existing PR #8 / D-010 and PR #9 remain relevant security/remote-mode foundations; they do not by themselves implement the expanded workspace.
- The current PR A should not be broadened opportunistically. Complete and review its bounded principal/scope foundation separately.
- Product and architecture specifications must be reconciled before coding the new chat/orchestration surfaces.
- Delivery should be staged; this decision does not authorise a large-bang implementation or relax founder approval gates.
- Customer segment, pricing, willingness to pay and PMF remain unvalidated hypotheses.

## Alternatives considered

1. **Chat wrapper first:** rejected as insufficient differentiation and weak project-state ownership.
2. **Autonomous orchestration first:** rejected as too complex and dependent on broad provider/agent permissions before users receive basic workspace value.
3. **Continuity gateway only:** retained as a useful foundation, rejected as the complete founder product vision.

## Required follow-up

1. Update current handoff so every agent reads this decision and product vision.
2. Map existing product/architecture docs and code against D-011; report conflicts without silently rewriting locked specs.
3. Propose a staged product architecture and migration plan.
4. Define provider connection contracts and truthful capability/privacy metadata.
5. Define project/context/task data model and permission model.
6. Keep PR #8 and #9 unmerged until separately reviewed and founder-approved.
