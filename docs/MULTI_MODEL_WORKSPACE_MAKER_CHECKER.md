# OpenVouch Product Evolution: Multi-Model Workspace & Maker–Checker

**Status:** Proposed post-v0.1 product evolution  
**Authority:** This document extends the product direction without changing or superseding the Locked Master Specification v1.0. The locked v0.1 scope and release gates remain unchanged.

## Product direction

OpenVouch may evolve into a single workspace in which users can work with multiple supported AI models, assign roles to them, and carry approved work and project context between them.

**Working positioning:** One workspace. Multiple models. Governed collaboration.

The value is not simply placing several model APIs behind one chat interface. The intended value is governed cross-model work: project-scoped context, controlled handoffs, continuity, policy enforcement and an auditable record of model activity.

## Core user workflow: Maker–Checker

A user starts a task and assigns one model as the Maker and another as the Checker.

1. The Maker receives the user-approved task context and produces an initial result.
2. OpenVouch packages the result and relevant task context as a structured handoff.
3. The policy engine evaluates the complete outbound payload for the Checker, including prompt, Maker output, attachments and recalled project context.
4. The Checker independently reviews the result, challenges assumptions and identifies errors, omissions and unsupported claims.
5. OpenVouch presents the Maker output, Checker review, disagreements and unresolved issues.
6. The user decides whether to revise, request another review or accept the result.

Roles must be configurable. For example, Gemini may be Maker and ChatGPT Checker, or the roles may be reversed. Additional roles such as Researcher or Reviewer may be explored later.

The Checker should receive an explicit review brief and should be encouraged to assess the work independently rather than merely agree with the Maker. The UI must distinguish model-generated claims from verified evidence and user decisions.

## Multi-model workspace capabilities

Potential capabilities, subject to validation:

- **Model selector:** connect supported cloud providers and local model runtimes.
- **Role assignment:** choose a model and task role for each stage.
- **Shared project context:** use the same approved, project-scoped memories, files and checkpoints across models.
- **User-directed handoff:** let the user choose the next model and approve the transfer.
- **Agent-requested delegation:** allow a model to request another model through a constrained OpenVouch tool, subject to policy and user permissions.
- **Continuity:** preserve structured task state, handoff packets and decisions across model changes.
- **Review workspace:** show outputs side by side, disagreements, evidence references and unresolved questions.
- **Activity record:** record which model received which approved context, what action was taken and what result was returned, without logging raw blocked secrets.

This does not imply that providers share private conversation histories or hidden session state. OpenVouch transfers only the context and artifacts explicitly assembled and approved through its own workspace.

## Orchestration modes

### 1. User-directed handoff — first implementation target

The user selects the Maker, then explicitly selects the Checker or next model. OpenVouch creates and policy-checks the handoff before dispatch.

This is the preferred first step because it is easier to understand, test and govern.

### 2. Agent-requested delegation — later capability

A model may request delegation through a constrained tool such as `delegate_to_model`. OpenVouch, not the requesting model, controls routing, destination selection, payload assembly, policy evaluation and dispatch.

The requesting model must not receive unrestricted provider credentials or direct network access to another model. Delegation must be bounded by project scope, allowed destinations, permissions, budgets/rate limits and user-configured approval rules.

## Non-negotiable security and architecture requirements

- Every outbound model request, including Maker, Checker and delegated calls, must pass through `dispatchThroughPolicyEngine(request)`.
- No UI component, agent tool, model adapter, file analyser or orchestration route may call a provider directly.
- The policy engine must inspect the complete payload: user prompt, Maker output, extracted attachments, recalled memories, checkpoint context and any other content being sent.
- Project and destination scopes must be enforced on every handoff.
- Local-to-cloud transitions must be visible and trigger policy re-evaluation.
- Ask-me decisions must pause before dispatch and require explicit user action.
- Scanner or policy errors must fail closed.
- Provider credentials must remain in the trusted OpenVouch runtime and must not be exposed to model prompts or delegated agents.
- Audit records must accurately describe routed actions and decisions. Do not claim provider-side retention, deletion or training controls that OpenVouch cannot enforce.
- The user remains the final authority for accepting conflicting or uncertain model outputs.

The existing invariant is unchanged: **one outbound policy chokepoint, with no bypass.**

## Provider and integration boundaries

The workspace can use provider APIs where available and supported local runtimes such as Ollama or LM Studio. Consumer subscriptions do not automatically include API access. Each integration needs its own authentication, capability, cost, rate-limit and terms assessment.

Products such as IDE agents or desktop assistants may require dedicated integrations; they should not be represented as ordinary model API endpoints unless the integration actually supports that behaviour.

OpenVouch must not promise universal access to every model or tool. Publish a tested compatibility matrix and distinguish fully supported, experimental and unavailable integrations.

## Proposed staged delivery

| Stage | Candidate capability | Release condition |
|---|---|---|
| v0.1 | Locked local memory, policy, continuity, MCP and proof-test foundation | All seven locked v0.1 release gates pass |
| v0.2 | Multiple model connections and user-directed handoffs | Every provider route uses the policy chokepoint; project isolation and JIT behaviour pass integration tests |
| v0.3 | Maker–Checker workflow and structured review UI | Repeatable evaluation shows useful error detection, traceable disagreements and user control |
| Later | Agent-requested delegation, multi-agent workflows and reusable role templates | Delegation permissions, budgets, auditability and abuse cases are tested |

These are proposed stages, not delivery commitments. They do not alter the ordered v0.1 PR sequence.

## Validation questions

Before committing to this as a major differentiator, validate:

1. Do target consultancy teams regularly use two or more AI assistants on the same engagement?
2. Does switching models currently cause meaningful context reconstruction or client-data handling friction?
3. Do users trust a second model's independent review enough to pay for it?
4. Which handoffs need human approval, and which can safely be automatic?
5. Which provider integrations are technically and commercially viable for the target users?

Measure task completion time, context reconstruction time, detected material errors, false-positive review findings, handoff failure rate, policy interventions, repeat weekly use and willingness to pay. Model count and number of orchestrated calls are not success metrics by themselves.

## Explicit non-goals and limitations

- Do not claim that models share native/private sessions.
- Do not claim that a Checker is inherently correct or independent merely because it is a different model.
- Do not claim universal provider compatibility.
- Do not allow a model to bypass OpenVouch policy by directly calling another provider.
- Do not treat model consensus as proof. Important claims still need evidence and human judgement.
- Do not expand v0.1 scope or delay its release gates to implement orchestration.

## Decision

Record multi-model workspace and Maker–Checker as a proposed post-v0.1 evolution. Preserve the locked master specification and complete the v0.1 foundation before implementation.
