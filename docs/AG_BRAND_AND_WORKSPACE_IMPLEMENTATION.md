# Antigravity Handoff — Open Tuck Brand, Theme & Workspace

**Status:** Design implementation brief  
**Source prototype:** [Brand, Theme & Workspace Previewer](./brand-theme-workspace-previewer.html)  
**Base:** current `main` at d39c564aad56c44e18c3d7ff8ed267ec368be86e

## Objective

Use the attached HTML prototype as the visual and interaction reference for implementing the Open Tuck product UI. This is a design reference, not production application code. Inspect the existing repository architecture and current UI before changing anything.

## Implement

1. Establish the Carbon & Zinc visual foundation with Cobalt, Indigo and Yellow accents.
2. Implement coherent dark and light themes using shared CSS custom properties. Keep the dark theme as the default.
3. Apply the Tucked Fold identity consistently in app shell, sidebar, favicon and relevant empty/loading states. Reuse canonical repository assets in `assets/logo-dark.svg`, `assets/logo-light.svg`, and `assets/favicon.svg`; do not create competing logo variants.
4. Translate the prototype's calm two-pane workspace into the actual app architecture: navigation/left rail, isolated project switcher, main conversation canvas, continuity/checkpoint affordance, destination/model status, and contextual inspector.
5. Implement the JIT What / Where / How review surface as a real UI affordance only where supported by existing product functionality. Keep actions and state honest; never simulate a successful policy decision or transmission in production.
6. Preserve responsive behaviour, keyboard access, focus visibility, semantic HTML, reduced-motion preferences and accessible contrast.
7. Use Inter for UI and JetBrains Mono for technical identifiers, hashes, lease tokens, MCP tools and payload diffs. Use Lucide-style monochrome chrome icons consistent with the prototype.

## Canonical design-token precedence

The locked repository brand scheme is authoritative. The prototype contains some exploratory values that differ; do not silently copy those over the locked tokens.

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

The prototype uses alternate surface/yellow values and additional derived tint variables. Keep useful derived variables, but derive them from the canonical values above. Maintain semantic roles: cobalt = primary interaction; indigo = continuity/checkpoints/handoffs; yellow = tuck spark/JIT attention; green = local/verified; amber = external/cloud/ASK; red = hard block/quarantine; grey = unverified.

## Non-negotiable product and security constraints

- Do not weaken or bypass the policy engine or its single outbound chokepoint, `dispatchThroughPolicyEngine(request)`.
- Preserve dual-mode local-only and remote operation.
- The UI must never imply that local inference is offline unless network independence is actually verified.
- Distinguish on-device, genuinely offline, user/organisation-hosted remote, and third-party hosted inference.
- A hard BLOCK cannot be overridden by a user-facing confirmation.
- ASK must pause before dispatch; scanner/policy failures must fail closed or quarantine.
- Preserve deny-by-default project isolation, scoped leases, immutable checkpoints, append-only/hash-chained audit, and the rule that raw blocked secrets are not persisted.
- Do not implement mock data as real functionality. Clearly label fixtures and demo-only states.
- Do not add React-only dependencies or icon packages until the actual app stack and dependency need are confirmed.

## Execution plan

1. Audit app entry points, styling system, routing, assets, existing components, tests and current product state.
2. Produce a concise mapping from prototype sections to real components and identify any architecture gaps.
3. Implement in small, reviewable commits/PRs; avoid broad rewrites.
4. Add/update tests for theme switching, responsive layout, accessibility and relevant UI states.
5. Run the existing test, lint, typecheck and build commands. Report exact commands and outcomes.
6. Provide screenshots or a preview URL for dark/light desktop and mobile.
7. Report what is implemented, what remains mock/demo-only, and any deviations from the reference.

Do not merge, deploy, alter production configuration, or change security/runtime behaviour without explicit approval.
