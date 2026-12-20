# OpenVouch Product Specification

**Status:** Draft baseline  
**Stage:** Pre-PMF / concept  
**Source of truth:** OpenVouch Product & PMF Brief, dated 20 December 2026

## 1. Product statement

OpenVouch is a governed context store plus a portable work-state record. It exposes client/project-scoped memory and versioned task handoffs to supported AI clients through MCP tools. Policy checks and evidence records apply to actions that pass through OpenVouch.

## 2. The job to be done

“When I return to a client engagement in a different AI tool, help me restore the correct project state—decisions, open work and evidence—without exposing another client’s context or starting from scratch.”

Initial buyer hypothesis: partner, practice lead or fractional CISO. Daily user: consultant or analyst.

## 3. Product pillars

### 3.1 Vouch Memory
A client/project vault for selected facts, decisions, constraints, references and approved summaries.

Requirements:
- Every record is associated with an explicit tenant and project scope.
- Store source, author, created/updated time, retention metadata and provenance.
- Users can inspect, correct and delete stored items through the appropriate interface.
- Retrieval is explicit and scope-bound.
- No cross-scope retrieval by default.

### 3.2 Vouch Continuity
A structured, versioned checkpoint containing:
- Task identifier and goal.
- Locked decisions and constraints.
- Last completed step.
- Open steps and next actions.
- Artifact references.
- Verification evidence and status.
- Monotonic version.

Lease/concurrency state is a separate transactional record. A lease is not part of the handoff packet. A packet is an explicit snapshot and does not restore a hidden provider session.

### 3.3 Vouch Shield (narrow MVP)
Policy checks on data written to or retrieved from OpenVouch:
- Secret and PII scanning.
- Scope and permission checks.
- Deny or quarantine on policy failure.
- Scanner failures fail closed or quarantine.
- Record decisions and relevant evidence.

This is not a universal prompt/file/model-response firewall. MCP host applications choose when to call connected tools.

### 3.4 Trust Evidence
Append-only event records for OpenVouch actions, including actor, scope, action, decision and timestamp. A report is limited to the events recorded by OpenVouch and must not imply visibility into all AI use or prove legal compliance.

## 4. Initial MCP tool contracts

1. `list_scopes`: list only scopes the caller is authorised to discover.
2. `recall`: retrieve context within an explicitly authorised scope.
3. `save`: persist a context item after scope and policy checks.
4. `checkpoint`: create a new version of a task handoff under concurrency control.
5. `resume`: retrieve an authorised handoff packet and its referenced state.
6. `flag_status`: surface policy/event status for an authorised item or task.

All tools require authenticated identity, explicit scope resolution, input validation, policy evaluation and audit handling. Tool output must not disclose cross-tenant existence or metadata.

## 5. MVP release gates

- Cross-tenant and cross-project isolation tests pass.
- Missing/ambiguous scope is denied.
- Stale leases cannot overwrite newer task state.
- Version increments are monotonic and concurrency-safe.
- Scanner outage/failure fails closed or quarantines.
- Retrieval outputs receive required policy checks.
- Trust report totals reconcile exactly to the underlying selected event set.
- Deletion behaviour and retention semantics are tested.
- No secrets or real customer evidence in fixtures, logs or demo environments.

## 6. Explicitly deferred

- Transparent inspection of every prompt, file and model response.
- Automatic rate-limit detection and provider failover.
- Full legal-hold and automated DPDP/GDPR data-subject workflows.
- Envelope-encrypted token vault and external WORM anchoring.
- Signed Skills marketplace and broad integration catalogue.
- Compliance certification or legal-compliance guarantee.
- Broader roles/ABAC and advanced governance until paid users demand them.

## 7. Validation requirements

Do not treat this specification as proof of demand. The brief recommends:
- 15–20 interviews with the target segment.
- Observe five real workflows.
- Run a concierge handoff prototype.
- Seek 3–5 paid design pilots.
- Measure repeated cross-provider checkpoint/resume, time to reconstruct state, packet corrections, scope confidence, support burden and renewal intent.

These are proposed internal validation gates, not completed activities or industry benchmarks.
