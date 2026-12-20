# OpenVouch — Product Direction (UI-first)

**Status:** Proposed direction / concept preview  
**Updated:** 20 December 2026  
**Validation:** Pre-PMF. This direction is a product hypothesis, not evidence of demand or implemented capability.

## Product thesis

**OpenVouch is a privacy-first AI workspace and context-control layer.** It helps people keep project context and work continuity across AI tools while deciding what information each model or destination is allowed to receive.

Working positioning: **Your AI workspace. Your rules.**

The product should be approachable through a graphical interface. It must not require users to understand MCP, a CLI, databases or agent infrastructure before they can get value.

## The user experience

The intended primary experience is a desktop workspace with:

- **Chat:** Ask questions, work through tasks and attach files such as documents, source files and build logs.
- **Projects:** Keep conversations, files, decisions and memory organised in explicit project spaces.
- **Memory:** Inspect, correct, export and delete stored context. Show provenance and the project it belongs to.
- **Continuity:** Create versioned checkpoints with decisions, completed work, open steps, artifacts and verification status. Resume a checkpoint from another supported client without claiming to restore a hidden provider session.
- **Model selection:** Choose a local model or an explicitly enabled external provider. Local inference is optional; core storage and continuity should not depend on a model being installed.
- **Privacy Centre:** Set data-sharing rules in language users understand, then inspect the actual outgoing payload before it leaves the device.
- **Activity:** Review policy decisions and actions OpenVouch actually observed.

CLI and MCP remain integration surfaces for developers and connected AI clients. They are not the primary onboarding experience.

## User-controlled data sharing

Privacy controls should be user-centric, configurable and transparent—not a blanket block that makes the product unusable.

For each data category, the user can choose:

| Rule | Behaviour |
|---|---|
| **Allow** | Share with the selected destination under the configured project rule. |
| **Ask** | Pause and request approval before sharing. |
| **Redact** | Mask or replace detected values before sharing. |
| **Block** | Do not send the detected data to that destination. |

Rules should be configurable by:
- Data category (for example: personal names, email addresses, phone numbers, credentials/secrets, financial information, health information and project content).
- Project or workspace.
- Destination model/provider.
- Operation (chat, file analysis, memory retrieval or tool action).

The interface should show what was detected, the confidence or reason where available, the destination, and the transformation or decision applied. A user should be able to review a request before sending it. Any per-request override must remain subject to higher-priority project or organisation policy where configured.

### Enforcement requirement

A visual toggle is not a security boundary. Policy must be enforced at a central outbound boundary before data is transmitted. The inspected content must include the actual prompt, attached-file extracted text and retrieved memory that will be sent—not merely filenames or UI labels.

Detection is imperfect. OpenVouch must communicate uncertainty and avoid claims of complete PII/DLP coverage. User approval to share data does not change the destination provider's own retention, training or processing terms.

## Architecture direction

1. **Desktop workspace UI** — chat, projects, files, memory, privacy review and activity.
2. **Local context and policy engine** — project isolation, memory, checkpoints, classification, redaction and outbound policy enforcement.
3. **Model adapter layer** — local model integrations first where practical; external providers only when explicitly configured.
4. **Local data vault** — conversations, files, context, policies and observed audit events, with export/deletion and security controls.
5. **MCP integrations** — connect supported external AI clients to scoped memory and continuity.
6. **Mobile companion** — a responsive companion experience for reviewing context, chatting and resuming work. Secure pairing and authenticated encrypted transport are prerequisites; a QR code alone is not a security design.
7. **Desktop execution bridge (later)** — optionally inspect approved project files and build output, propose diffs and request explicit approval before writing files or running commands.

The mobile companion and desktop execution bridge are future capabilities, not part of the current implementation.

## Delivery sequence

### Stage 0 — Product validation and architecture decision
- Validate the problem with individual users and small professional teams, not only the original GRC segment.
- Observe real workflows involving multiple AI tools, files and sensitive context.
- Test whether users understand and trust the Allow / Ask / Redact / Block model.
- Decide desktop shell and local service boundaries before committing to a UI stack.

### Stage 1 — Desktop UI foundation
- Establish the desktop workspace shell and responsive layout.
- Implement projects, chat surface, file attachment flow and model destination selection.
- Reuse/refactor the existing local context engine where it is sound.
- Keep the existing MCP service as an integration path, not the whole product.

### Stage 2 — Privacy policy engine and review
- Implement category-based policy evaluation at the outbound boundary.
- Support Allow / Ask / Redact / Block, initially for a deliberately narrow set of well-tested categories.
- Show a pre-send review of destination, detected data and applied transformations.
- Test false positives, false negatives, file extraction, retrieved-memory handling and policy precedence.
- Do not market this as a universal DLP firewall.

### Stage 3 — Memory and continuity in the UI
- Inspectable project memory with provenance and lifecycle controls.
- Versioned checkpoints and resume flows.
- Verify project isolation and prevent cross-project context leakage.

### Stage 4 — Integrations and mobile companion
- Expand MCP integrations after the desktop workflow is reliable.
- Start mobile as a responsive companion/PWA if technically viable.
- Add secure device pairing and a clear offline/online trust model before remote access.

### Stage 5 — Controlled desktop actions
- Add read-only inspection first.
- Then proposed patches with visible diffs.
- Require explicit approval for writes and shell commands; use least privilege, sandboxing/allowlists, cancellation and audit events.

## What OpenVouch is not claiming

- It does not currently inspect every prompt or file used by every AI application.
- It is not yet a universal model router, inference gateway or DLP firewall.
- Local-first does not automatically mean encrypted or secure against a compromised host.
- A checkpoint does not restore a hidden session inside another provider.
- Audit records only describe actions that pass through and are observed by OpenVouch.
- The UI preview is illustrative. It is not a screenshot of a working product.

## Product validation questions

1. Do users repeatedly move the same work between AI tools and devices?
2. Which context do they actually want shared, and which categories should require approval or redaction?
3. Will they trust an outbound review enough to use it on real work?
4. Does project-scoped continuity save measurable reconstruction time?
5. Which local and external model integrations are essential for the first useful workflow?

Success should be measured through repeated use, successful resume, reduced reconstruction time, policy-review completion, correction rates, scope confidence and willingness to pay—not GitHub stars alone.

## Preview

The concept image below illustrates the proposed desktop experience. It is a design direction only; all capabilities shown require implementation and validation.

![OpenVouch desktop workspace concept preview](assets/openvouch-workspace-preview.svg)
