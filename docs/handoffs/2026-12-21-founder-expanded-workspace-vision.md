# Handoff — Founder Expanded Workspace Vision

**Date:** 2026-12-21  
**Work type:** Product/architecture reconciliation; documentation and inspection only  
**Branch:** docs/founder-expanded-workspace-vision  
**Parent:** feat/pr-a-principal-scope-authorization (stacked on PR #8)

## Founder decision

The founder agreed to the operating model **workspace-first, orchestration-native**.

Open Tuck should be a governed AI workspace with:
1. Unified multi-assistant chat and explicit provider connections.
2. Persistent projects with personal, project and task context scopes.
3. Configurable per-project agent roles and @/slash task assignment.
4. Parallel independent work, task dependencies, artifact conflict controls.
5. Versioned continuity, evidence and agent accountability.
6. Privacy/security control plane: PII/secret detection, masking, ask/block/quarantine, sourced provider privacy metadata, audit.
7. Governed MCP, plugins/connectors, IDE agents, files and local-model ecosystem.

The workspace owns project state; provider models and agents are replaceable execution systems.

## Canonical new documents

- docs/PRODUCT_VISION.md — complete founder product direction and boundaries.
- docs/ADR_D-011_WORKSPACE_FIRST_PRODUCT_DIRECTION.md — decision record.
- docs/DECISIONS.md — D-011 appended; D-001 superseded as complete product strategy.
- docs/HANDOFF.md — updated canonical handoff; every agent reads it first.
- docs/HANDOFF_PROTOCOL.md — existing mandatory protocol.

## Important retained constraints

- Workspace-first, orchestration-native; direct chat should provide standalone value.
- Do not hardcode provider-to-role mappings.
- Provider account OAuth, API keys, MCP, plugins, IDE agents and local models are distinct connection types. A consumer web login does not automatically grant API access or subscription entitlements.
- Provider training/retention status must be sourced, dated and confidence-labelled; unknown is “Not verified”.
- Open Tuck governs only traffic routed through its controlled integrations; no universal DLP claim.
- Personal/project/task contexts are separate; minimum necessary authorised context only.
- User-directed assignment/handoff first. No silent failover, quota bypass, hidden session cloning or guaranteed provider availability.
- Preserve Dual-Mode Core, six locked MCP tool IDs, one dispatchThroughPolicyEngine(request) chokepoint, full-payload inspection, fail-closed policy, deny-by-default isolation, immutable checkpoints, separate leases and append-only/hash-chained audit.
- No raw blocked secrets in logs.
- No merge, publish or deploy without explicit founder approval.

## Current repository/PR state at handoff creation

- PR #8: draft ADR D-010, unmerged.
- PR #9: draft PR A trusted principal/scope foundation, unmerged; stacked on PR #8.
- This branch is stacked on PR #9 for reviewable product-direction documentation.
- This branch does not change runtime code. No tests are required for the docs-only changes, but verify the exact diff and GitHub branch/PR state.

## Required receiving-agent work

1. Independently inspect GitHub before doing anything: open PRs, branch heads, commit SHAs, current default branch and CI status.
2. Read docs/HANDOFF.md, this packet, docs/PRODUCT_VISION.md, ADR D-011, ADR D-010, docs/DECISIONS.md, docs/HANDOFF_PROTOCOL.md.
3. Read the existing PRODUCT_SPEC.md, ARCHITECTURE.md, IMPLEMENTATION_PLAN_V0_1.md and FUTURE_MULTI_MODEL_COLLABORATION.md.
4. Produce a conflict/gap matrix showing:
   - existing locked v0.1 contract;
   - founder-approved target product;
   - compatible existing foundations;
   - conflicts requiring explicit decision;
   - features that should be deferred.
5. Propose a staged architecture and migration plan for provider connection adapters, workspace/chat, projects/context, orchestration, task concurrency, privacy metadata and policy-enforced execution.
6. Trace all provider execution paths and explain how the single policy chokepoint is preserved. Identify bypass paths and unsupported provider integrations explicitly.
7. Do not change runtime code or silently rewrite locked specifications. Do not broaden PR A. Do not create implementation PRs until the founder reviews the gap matrix and target architecture.
8. Report exact repository evidence and CI status. No unverified claims.

## Acceptance criteria

- Founder vision is unambiguously available to future agents from GitHub.
- Existing locked invariants are explicitly preserved.
- The difference between current implementation, approved direction and unresolved design choices is clear.
- Antigravity can resume from GitHub without needing this chat transcript.
