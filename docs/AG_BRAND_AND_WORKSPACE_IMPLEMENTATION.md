# Antigravity Handoff — Open Tuck Visual Direction

**Status:** Visual exploration brief  
**Visual references:**
- [Brand, Theme & Workspace Previewer](./brand-theme-workspace-previewer.html)
- [Governed AI Workspace mockup](./governed-ai-workspace-reference.html)
**Base:** current `main` at d39c564aad56c44e18c3d7ff8ed267ec368be86e

## Purpose — read this first

Both HTML files are **visual mockups only**. They are supplied as visual inspiration to communicate a possible look and feel for Open Tuck. They are not product specifications, architecture documents, functional requirements, workflow definitions, or implementation blueprints.

Use them to explore and inform:
- Visual hierarchy, composition, spacing, typography, colour and surface treatments.
- Workspace layout possibilities, including navigation, central work area and contextual side panels.
- How projects, models, agents, memory, checkpoints and security-related information might be visually represented.
- Interaction styling, transitions, responsive behaviour and the overall product feel.

Do not infer from either mockup that a depicted feature, workflow, data model, control, integration or state is approved or exists. Do not reproduce the mockup's demo flows simply because they are clickable. The second mockup is not a richer product specification; it is another visual reference.

## Source-of-truth hierarchy

1. The current locked Open Tuck governing product specification and accepted repository decisions define product scope, behaviour, architecture and security requirements.
2. The actual codebase defines the existing implementation, technical constraints and available capabilities.
3. These two HTML mockups provide visual inspiration only.

If a mockup conflicts with the governing specification, repository architecture or implemented behaviour, ignore the mockup. Do not add features or change product semantics to match a visual example. Identify any design idea that would require a product decision and ask before treating it as scope.

## Visual direction to explore

- A restrained Carbon & Zinc foundation with Cobalt, Indigo and Yellow accents.
- Coherent dark and light themes, using shared design tokens; dark may be explored as the default unless the product's current settings specify otherwise.
- The Tucked Fold identity applied consistently where appropriate. Reuse canonical repository assets in `assets/logo-dark.svg`, `assets/logo-light.svg`, and `assets/favicon.svg`; do not create competing logo variants.
- A workspace composition that feels focused and capable rather than dashboard-heavy. The mockups show alternative ways to arrange navigation, work canvas and contextual information; treat these as layout ideas, not mandated panes.
- Inter for UI and JetBrains Mono for technical identifiers, hashes, lease tokens, MCP tools and payload diffs, if compatible with the existing stack.
- Lucide-style monochrome chrome icons, if compatible with the existing stack.
- Responsive behaviour, keyboard access, visible focus, semantic HTML, reduced-motion preferences and accessible contrast.

## Canonical design-token precedence

The locked repository brand scheme is authoritative. The mockups contain exploratory values that may differ; do not silently copy those over the locked tokens.

| Token | Dark | Light |
|---|---|---|
| canvas | #0A0B0E | #FAFAFA |
| surface | #121317 | #FFFFFF |
| elevated | #181A20 | #F4F4F5 |
| subtle border | #27272A | #E4E4E7 |
| primary text | #FAFAFA | #0A0B0E |
| muted text | #A1A1AA | #52525B |
| cobalt | #3B82F6 | #2563EB |
| indigo | #6366F1 | #4F46E5 |
| yellow | #FACC15 | #CA8A04 |
| local trust | #10B981 | #059669 |
| cloud / ASK | #F59E0B | #D97706 |
| hard block | #EF4444 | #DC2626 |
| unverified | #71717A | #71717A |

Maintain semantic roles: cobalt = primary interaction; indigo = continuity/checkpoints/handoffs; yellow = tuck spark/JIT attention; green = local/verified; amber = external/cloud/ASK; red = hard block/quarantine; grey = unverified. Derived tints may be created from these canonical values.

## Non-negotiable product and security constraints

These constraints come from the locked Open Tuck governing specification and repository decisions — **not from either visual mockup**. They remain binding regardless of the visual direction chosen.

- Do not weaken or bypass the policy engine or its single outbound chokepoint, `dispatchThroughPolicyEngine(request)`.
- Preserve dual-mode local-only and remote operation.
- Never imply that local inference is offline unless network independence is actually verified.
- Distinguish on-device, genuinely offline, user/organisation-hosted remote, and third-party hosted inference.
- A hard BLOCK cannot be overridden by a user-facing confirmation.
- ASK must pause before dispatch; scanner/policy failures must fail closed or quarantine.
- Preserve deny-by-default project isolation, scoped leases, immutable checkpoints, append-only/hash-chained audit, and the rule that raw blocked secrets are not persisted.
- Never represent fixture data or a visual demonstration as a real model call, policy decision, dispatch, checkpoint or audit record.
- Do not add dependencies or change the application stack based solely on a mockup.

## Expected approach

1. Inspect the current repository, governing specification, app architecture, design system and existing UI before proposing changes.
2. Treat the mockups as moodboards/reference material. Extract visual principles, not feature requirements.
3. Propose a visual direction and map it to the existing application structure. Clearly separate visual changes from any proposed product or backend work.
4. Do not implement a depicted feature or workflow unless it is already supported by the governing specification and the task is explicitly in scope.
5. Preserve responsive behaviour, accessibility and existing tests.
6. If implementation is requested, make small, reviewable changes and report exact commands and outcomes.
7. Do not merge, deploy, alter production configuration, or change security/runtime behaviour without explicit approval.

## Mockup limitations

Both files are static visual concepts and may contain seeded fixture data, simulated handlers, placeholder states or illustrative provider claims. Their contents do not establish that:
- Any named project, task, memory, checkpoint, event, hash, lease or evidence record exists.
- A send, handoff, dispatch, export, project switch or toast corresponds to a real backend operation.
- A provider's privacy, training, retention or verification claims are current or verified.
- A local model is genuinely offline or network-independent.
- A visual control is approved product scope.

Do not transplant their HTML, CSS, JavaScript, Tailwind CDN usage or implementation patterns into the application without independently checking the repository's stack and security posture. Where a visual concept cannot be supported by current product behaviour, do not fabricate functionality to make the screen look complete.
