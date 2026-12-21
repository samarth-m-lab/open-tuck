# Open Tuck — Frontend UX Specification (v0.1)

**Status:** Locked UX requirements translated from the Open Tuck Master Specification v1.0.  
**Scope:** Localhost workspace at `127.0.0.1:3141`.  
**Product rule:** The interface must make privacy decisions understandable without turning every message into a security interruption.

## 1. Experience principles

1. Calm by default; interrupt only when a policy decision is required.
2. Make destination and data movement visible before dispatch.
3. Show the exact outgoing payload after transformations when the user asks to inspect it.
4. Give users meaningful, equally weighted choices at a JIT gate.
5. Never hide a block behind a warning or make a blocked secret sendable through a casual override.
6. Keep policy controls understandable to a consultant, not only to a developer.

## 2. Workspace layout

- **Left pane:** project navigation, provider/destination selector, recent tasks and checkpoints.
- **Center pane:** wide conversation/work area, composer and attachment affordances.
- **Right Payload & Policy Inspector:** collapsed by default. Opens as a slide-over drawer when the user selects **Inspect**, or when a Tier 3 decision requires focused review.
- The inspector must not permanently consume the central work area.
- Use a calm visual hierarchy, restrained colour and plain language.

The default is a two-pane layout (left navigation + center work area); the right inspector is an on-demand layer, not a permanently visible third column.

## 3. Destination state

Always distinguish the destination clearly:

- **On-device / Local:** green indicator, e.g. `On device · Ollama`.
- **External Cloud:** amber indicator and explicit wording, e.g. `External Cloud · Leaves this device · ChatGPT`.

Changing from a local destination to an external cloud destination must re-evaluate policy and may trigger Tier 3 on the first project-to-cloud transition.

The UI must not imply that Open Tuck controls a provider's retention or training policies after approved data leaves the device.

## 4. Three-tier Just-In-Time (JIT) model

### Tier 1 — Ambient / silent

**Trigger:** Clean message, or a message sent to an on-device local model where detected categories are allowed.

**UI:** No modal or blocking prompt. Show a quiet one-line reassurance pill near the message, for example: `Stayed on device · Ollama`.

**Outcome:** Normal work continues without interruption.

### Tier 2 — Auto-handled toast

**Trigger:** A configured policy automatically transforms content for an approved destination, such as redacting an email address or phone number.

**UI:** Apply the transformation, send the transformed payload, then show a non-blocking toast and inline pill, for example: `Masked 1 email · Inspect`.

**Outcome:** No stop-and-click. The user can inspect what was detected and what changed after the send.

### Tier 3 — Focused JIT gate

**Trigger:**
- A category has policy `ASK`.
- A category has policy `BLOCK`.
- First use of an external cloud destination for a project.

**UI:** Pause immediately above the Send bar. Show a compact **What · Where · How** card. Do not dispatch until the user makes an allowed decision.

The card must show:
- **WHAT:** detected categories, examples safely masked, detector confidence and counts.
- **WHERE:** destination type and exact provider/model; explicitly say when data leaves the device.
- **HOW:** exact planned transformations and the policy outcome.

Actions:
- **Cancel:** stop dispatch.
- **Mask & Send:** apply the displayed redactions and send only the transformed payload, provided no non-overridable BLOCK remains.
- **Send [permitted item] Once:** available only for ASK-class items where policy permits a one-time user decision. Never offer a send-once bypass for API keys/secrets configured as BLOCK.

Also provide:
- **Inspect exact outgoing text:** opens the Inspector with before/after payload diff.
- **Remember my choice:** persists a narrowly scoped rule for the current project + destination + data category. It must not silently create a global rule.

### Example card

**Before this leaves your device** · Tier 3 review

- **WHAT:** 1 personal name (heuristic) · 1 API key (high confidence)
- **WHERE:** External Cloud · ChatGPT (leaves this device; provider policies apply)
- **HOW:** API key stripped · personal name requires your decision

Controls: `Inspect exact outgoing text`, `Remember my choice for this project + provider`, `Cancel`, `Mask & Send`, and (for the ASK item only) `Send Name Once`.

## 5. Default policy matrix

Policies are configurable by data category, project and destination type.

| Data category | Detection basis | Local default | External cloud default |
|---|---|---:|---:|
| API keys & secrets | Pattern + entropy (e.g. sk-live-, ghp_, AKIA, PEM, Bearer) | REDACT | BLOCK |
| Email address | High-confidence pattern | ALLOW | REDACT |
| Phone number | High-confidence pattern | ALLOW | REDACT |
| Personal names | Heuristic; review recommended | ALLOW | ASK |
| Financial / ID | PAN, card Luhn, account IDs | ALLOW | ASK |
| Project documents | Attached files and scoped project memory | ALLOW | ALLOW |

The policy matrix is a default, not a claim that scanners are perfect. Users may configure permitted categories, but a mandatory scanner failure must fail closed or quarantine.

## 6. Payload & Policy Inspector

Collapsed by default. When opened, it should expose:

- Exact assembled payload sections: typed prompt, extracted attachment text, recalled project memories and checkpoint context.
- Destination and policy context.
- Detections with category, confidence and safe masked preview.
- Before/after diff for redactions.
- Final outgoing payload, exactly as it will be sent.
- Decision outcome and the recorded event reference.

Never display raw blocked secrets in the activity ledger or report. Inspection of sensitive content must remain local and be protected from accidental disclosure.

## 7. Policy preference persistence

- Remembered choices are scoped to project + destination + data category.
- Persist the policy rule, not the sensitive value that triggered it.
- A changed destination or project causes policy re-evaluation.
- The user can inspect and change remembered rules in the Privacy Centre.
- A remembered rule cannot override a hard BLOCK for secrets.

## 8. Accessibility and interaction requirements

- All JIT actions keyboard accessible.
- Focus moves into the Tier 3 card when it appears and returns to the composer on cancel/decision.
- Do not rely on colour alone: pair destination colours with explicit labels and icons/text.
- Announce Tier 2 transformations to assistive technology without stealing focus.
- Keep action labels explicit; no ambiguous icon-only security controls.
- Show detector confidence and explain heuristic detections as uncertain.

## 9. Frontend acceptance criteria

1. Clean local send produces Tier 1 ambient reassurance and no modal.
2. Approved cloud redaction produces Tier 2 toast and a usable Inspect action.
3. ASK pauses before any network dispatch and requires explicit action.
4. BLOCK prevents outbound transmission; zero provider calls occur for blocked unredacted payloads.
5. First project-to-cloud transition triggers Tier 3 review.
6. The outgoing payload preview matches the exact bytes/text passed to the provider adapter.
7. Remembered choices apply only to the intended project, destination and category.
8. Inspector is collapsed by default and opens on demand.
9. Local and cloud destinations are distinguishable without colour alone.
10. No UI component or chat route calls a provider directly; all provider dispatch uses `dispatchThroughPolicyEngine(request)`.
