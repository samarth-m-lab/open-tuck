# Open Tuck — Future Multi-Model Collaboration Direction

**Status:** Proposed post-v0.1 product direction; not part of the locked v0.1 implementation contract.

## Vision

Open Tuck may evolve from a governed memory and continuity layer into a workspace where multiple AI assistants collaborate on one user-directed task while sharing the correct project context and remaining inside the same policy boundary.

The proposed experience is not another model picker or an unrestricted model router. It is governed task collaboration.

## Maker–Checker workflow hypothesis

1. The user creates a task and chooses a supported model as the Maker.
2. The Maker produces an artifact and a structured checkpoint.
3. Open Tuck records the handoff packet and its version.
4. The user explicitly sends the artifact and permitted context to a Checker model.
5. The Checker reviews the work against the task's requirements and returns findings.
6. The user decides whether to accept, revise or request another pass.
7. Each handoff, model destination, policy decision and resulting artifact is recorded.

## Candidate capabilities

- User-directed model-to-model handoff.
- Maker and Checker roles per task.
- Shared, scope-bound task context.
- Versioned artifact and review history.
- Verification status and unresolved findings.
- Per-model destination permissions.
- JIT privacy review before context or artifacts leave the device.
- Evidence of recorded handoffs and decisions.

## Non-negotiable constraints

- This does not change v0.1's six MCP tools or local-first architecture.
- Every model-bound payload must pass through `dispatchThroughPolicyEngine(request)`.
- No autonomous routing or provider failover is implied.
- User approval remains explicit for cross-provider handoffs.
- Each model receives only the minimum authorised task context.
- Provider retention/training policies apply after approved data leaves the device.
- The audit trail describes Open Tuck-recorded events only.

## Validation before build

Do not implement orchestration merely because it is technically attractive. Validate:
- Whether users need a Maker–Checker workflow in real engagements.
- Which review types are valuable (e.g. evidence completeness, control mapping, policy consistency).
- Whether users trust one model to review another model's work.
- Whether review outcomes are measurably better than a single-model workflow.
- Whether users will repeatedly use and pay for this workflow.

The priority and relationship of this proposal to the existing Wave 3 ecosystem roadmap must be decided after v0.1 usage and customer evidence. It does not silently replace the locked master roadmap.
