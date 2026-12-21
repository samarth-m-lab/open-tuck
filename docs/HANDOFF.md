# Open Tuck — Current Project Handoff

**Last updated:** 2026-12-21  
**Canonical handoff:** This file is the first read for every new Open Tuck assistant/coding-agent session. Follow `docs/HANDOFF_PROTOCOL.md`.

## Product objective

Build Open Tuck as governed context infrastructure for multi-model AI. Its immediate continuity jobs are:
1. Preserve and transfer task state between AI models without manual context copying.
2. Allow another available, authorised model to resume when the current model/provider reaches a usage limit or becomes unavailable.

Open Tuck does not bypass provider quotas, guarantee model availability, clone hidden provider sessions, or silently fail over confidential work.

## Current active workstream

**PR A — Trusted principal and scope authorization foundation**  
Task packet: `docs/handoffs/2026-12-21-dual-mode-core-remote-first.md`  
ADR: `docs/ADR_D-010_DUAL_MODE_CORE.md`  
Branch: `feat/pr-a-principal-scope-authorization`  
Base: `feat/dual-mode-core-adr-d010` (stacked on PR #8)  
Architecture ADR: Draft PR #8 — https://github.com/samarth-m-lab/open-tuck/pull/8  
Implementation: Draft PR #9 — https://github.com/samarth-m-lab/open-tuck/pull/9  
Status: Founder approved Dual-Mode Core. ADR/handoff docs are in draft PR #8. PR A code is in draft PR #9: trusted Principal model, per-principal scope checks and tests. GitHub Actions build and tests passed on commits `db257b8` and `eb12751`; the final additional malformed-principal test and handoff-only commits are not yet covered by a reported CI run. Vercel preview is Ready. No merge or deployment.

## Approved direction

- Adopt Option C: Dual-Mode Core.
- Build Remote Mode first for phone/browser and remote MCP access.
- Preserve Local-Only Mode as a first-class supported mode: local SQLite + FTS5, localhost UI at `127.0.0.1:3141`, MCP stdio, no required cloud dependency.
- Keep the six locked MCP tool IDs and the single `dispatchThroughPolicyEngine(request)` outbound chokepoint.
- Keep immutable checkpoint packets and separate task leases.
- No autonomous routing, hidden session cloning or silent provider failover.

## Provisional choices (not yet vendor/implementation locked)

- Public landing/demo remains `www.opentuck.com`.
- Authenticated workspace and remote MCP proposed at `app.opentuck.com` and `/mcp`.
- Email magic link is the preferred initial website sign-in.
- Supabase Auth + Postgres/RLS is the preferred pilot candidate, subject to compatibility, security, migration, backup, retention and cost review.
- Current ChatGPT custom MCP connections are documented as web-only, not supported in the ChatGPT mobile app. The Open Tuck workspace itself must be responsive and usable in mobile browsers. Verify Claude remote MCP support and all OAuth/client flows before claiming compatibility.

## Engineering rules

- Inspect before editing. Small, reviewable PRs. Tests with each behaviour change.
- Prove security boundaries; don't rely on happy-path tests alone.
- Report exact files, commands and outputs. Never claim a test passed unless actually run.
- No merge, publish, production deployment or destructive operation without explicit founder approval.
- Treat locked specs as authoritative; propose changes through ADRs.

## Latest checkpoint

The founder approved Option C at the architecture-direction level. The architecture gap report was reviewed. A branch named `feat/dual-mode-core-adr-d010` was created from `main` for the ADR and handoff documentation.

The agent previously attempting to create this branch hit an individual usage quota. No implementation work from that failed attempt is assumed complete.

## Immediate next action

Review PR #8 and PR #9. Wait for GitHub Actions build/tests. If they pass, inspect the complete PR diff and address review findings. Next implement authenticated remote identity/token validation in a separate PR; do not weaken loopback-only local server or claim ChatGPT mobile-app MCP support.
