# ADR D-010 — Dual-Mode Core with Remote Mode

**Date:** 2026-12-21  
**Status:** Accepted in principle; implementation details remain gated  
**Decision owner:** Product founder  
**Supersedes:** The v0.1 deferral of hosted/remote operation only to the extent explicitly stated below.

## Context

The approved product priority is to make Open Tuck usable from a phone/browser and connectable to supported remote MCP clients, while retaining a genuinely local-only installation. The current architecture is local SQLite + FTS5, localhost UI at `127.0.0.1:3141`, and MCP stdio. That local transport cannot, by itself, serve remote browser/mobile clients.

The product's two primary continuity jobs are:
1. Move a task between AI models with a versioned, inspectable checkpoint rather than manual context copying.
2. Let an available, authorised model resume a task when another provider or account reaches a usage limit or becomes unavailable.

Open Tuck preserves and transfers task state; it does not remove provider quotas, guarantee another model is available, or silently route confidential work to another provider.

## Decision

Adopt a **Dual-Mode Core** architecture, with **Remote Mode implemented first** for the immediate browser/mobile milestone, while keeping Local-Only Mode a first-class supported mode.

### Mode 1 — Local-Only
- Local TypeScript runtime and MCP stdio.
- Local UI bound to `127.0.0.1:3141`.
- SQLite + FTS5 at `~/.opentuck/opentuck.db`.
- No required cloud account, hosted database, API key, or network service for local-only use.
- Existing six MCP tool identifiers and local policy boundary remain supported.

### Mode 2 — Remote Hosted
- Authenticated responsive browser workspace (desktop and mobile browsers) and remote MCP over HTTPS Streamable HTTP. ChatGPT's current custom MCP connection flow is web-only; mobile-browser access to Open Tuck's own workspace is a separate supported product surface.
- Explicitly labelled **REMOTE HOSTED**; do not describe hosted storage as local-first or on-device.
- User identity and project membership are resolved server-side from verified credentials. Caller-supplied project/scope IDs are never authority.
- Tenant/project isolation is enforced in application services and, where supported, database policy (e.g. Postgres RLS).
- Authentication, token lifecycle, revocation, rate limiting, CSRF/session protections, request limits and audit handling are mandatory before public exposure.
- Remote Mode must use the same domain/application policy services and the same single outbound chokepoint: `dispatchThroughPolicyEngine(request)`.
- Remote data handling and retention must be documented clearly before user data is accepted.

## Invariants preserved across both modes

1. The six locked MCP tool IDs remain unchanged: `vouch_list_scopes`, `vouch_recall`, `vouch_save`, `vouch_checkpoint`, `vouch_resume`, `vouch_flag_status`.
2. Every model-bound outbound request passes through `dispatchThroughPolicyEngine(request)`; no transport or UI creates a bypass.
3. The full assembled payload is inspected: prompt, extracted files, recalled memories and checkpoint context.
4. ASK pauses before dispatch; hard BLOCK cannot be overridden; scanner/policy failure fails closed or quarantines.
5. Project/scope isolation is deny-by-default and tested against cross-user and cross-project access.
6. Handoff packet versions remain immutable; lease/concurrency state remains separate; stale writes return 409.
7. Audit evidence remains append-only/hash-chained and contains no raw blocked secrets.
8. Destructive purge is never exposed as an agent-callable MCP tool.
9. Direct prompts/files sent outside connected Open Tuck tools remain outside its governance and audit boundary.
10. Cross-model resume is explicit and user-authorised. No autonomous model routing, hidden session cloning, or silent provider failover is introduced by this ADR.

## Storage and adapter direction

A storage abstraction may be introduced only where it reflects real shared application operations and can be tested against both backends. Do not force superficial SQLite/Postgres parity where transaction, FTS or concurrency semantics differ.

- Local Mode retains SQLite + FTS5.
- Remote Mode may use managed Postgres with RLS, subject to a documented threat model, migration plan, backup/recovery plan, data-retention policy and cost review.
- The initial implementation must not make remote storage a dependency of Local-Only Mode.
- Never store unredacted blocked secrets in remote persistence, logs or audit events.

## Initial deployment direction (provisional)

- Keep `www.opentuck.com` as the public landing/demo surface.
- Use `app.opentuck.com` for the authenticated workspace and remote MCP endpoint (proposed `/mcp`).
- Email magic-link sign-in is the preferred initial user experience. OAuth 2.1 requirements for MCP authorisation are a separate protocol concern and must not be conflated with website login.
- Supabase Auth/Postgres + RLS is the preferred pilot candidate, not yet an unconditional vendor lock-in. Validate current MCP client registration/authorization compatibility and deployment constraints before implementation.

## Required validation before public launch

- Verify current ChatGPT Web and Claude remote MCP connection flows with actual accounts and supported client versions; do not rely on assumptions in planning documents. OpenAI's current custom MCP connection guidance says ChatGPT custom MCP connections are web-only, not available in the ChatGPT mobile app. Therefore v1 phone access means the Open Tuck responsive web workspace in a mobile browser; do not promise ChatGPT mobile-app MCP integration until OpenAI documents/supports it.
- Test OAuth metadata, exact redirect URI validation, PKCE, audience/resource binding, token expiry, refresh rotation and immediate revocation as applicable to each client.
- Prove no anonymous reads/writes and no cross-user/project access.
- Prove policy interception and zero-bypass behaviour for every transport.
- Verify CSRF/session controls, rate limiting, body limits, timeouts, abuse controls and safe error responses.
- Verify Local-Only Mode still works with networking disabled.
- Document data location, encryption boundaries, retention, export and deletion behaviour before accepting real customer data.

## Delivery sequence

- **PR A — Core seams and security foundations:** inspect current implementation; define minimal storage/service seams; map authenticated principal to authorised scopes; document schema/migration and Node/native-addon compatibility; add read-only MCP annotations where appropriate; tests for invariants. Do not prematurely implement the full remote server in this PR.
- **PR B — Remote MCP:** Streamable HTTP endpoint, authentication/authorisation integration, token lifecycle, rate limits and adversarial tests.
- **PR C — Authenticated mobile-first workspace:** sign-in, session management, JIT controls and responsive workspace.
- **PR D — Projects, ingestion and continuity:** project management, policy-checked file ingestion, memory editing, checkpoint/resume and conflict recovery.
- **PR E — Ledger and Vouch Report:** verification UI, reconciled report and cross-device integration tests.

Each PR must be independently reviewable and test-verified. No merge, package publication or production deployment without explicit founder approval.

## Open questions

These remain unresolved until evidence is produced:
- Final hosted database/provider and hosting topology.
- Exact MCP OAuth registration method and client compatibility.
- Whether remote data is encrypted at rest with provider-managed keys, application-level envelope encryption, or both; E2E encryption is not claimed until designed and tested.
- Free-tier limits, real operating cost and the point at which a paid tier is required.
- Remote account recovery, export and deletion semantics.
