# Three-Agent Collaboration Workflow (Minimal Starter) - Design Doc

**Date:** 2026-12-28
**Status:** Approved by founder (Approach A)
**Scope:** Local-first, `$0/month`, human-relayed workflow for Antigravity (builder), ChatGPT (architect), Gemini (independent reviewer), and Founder (final decision-maker).

## Intent & Why

Open Tuck should make multi-model work **cumulative**, not just parallel chats: one agent's reasoning becomes another agent's compact, trustworthy context, disagreements stay visible, proposals stay distinct from founder-approved decisions, and implementation/verification evidence survives model switches.

## Goals

1. One shared task record per `(scope_id, task_id)` holding objective, context (reused from Tuck Memory), constraints, and acceptance criteria.
2. One structured agent response format (compact JSON or structured Markdown reply template).
3. A compact copyable Markdown brief for consumer ChatGPT and Gemini web apps.
4. A paste-back submission path scanned by Tuck Shield before storage.
5. Strict separation between `proposed` recommendations and `approved` / `rejected` / `deferred` founder decisions.
6. Explicit `open` vs. `resolved_by_founder` disagreement tracking (never auto-resolved).
7. Reuse existing immutable, versioned `handoff_packets` checkpoints and `task_leases`.
8. Track execution and verification evidence separately from test pass/fail (acceptance-criteria status).
9. Honest relay provenance (`relay_mode: "manual_relay"` for pasted consumer-app replies; never fabricate another agent's response or imply direct API/MCP contact).
10. Preserve local-first architecture (`127.0.0.1:3141`, SQLite + FTS5) and **zero changes** to the six locked MCP tools in `src/index.ts`.

## Non-Goals / Anti-Goals

- Do **not** alter or expand the six locked MCP tools.
- Do **not** add paid model API integrations, API keys, or autonomous provider routing.
- Do **not** build a multi-model orchestration daemon or background chat window.
- Do **not** touch production data or existing user databases.

## Approaches Considered

- **Approach A (Selected):** Minimal additive layer inside Tuck Continuity - one pure helper module (`src/collab.ts`), one append-only SQLite table (`collab_entries`), three local REST endpoints (`GET /api/collab`, `POST /api/collab/entries`, `GET /api/collab/brief`), and a compact panel in the existing Tuck Continuity UI. Reuses `handoff_packets`, `memories`, `scanText()`, `scanForPromptInjection()`, and `audit_events`.
- **Approach B (Rejected):** Docs + Markdown template only. Lowest code change, but cannot enforce proposed-vs-approved separation, open disagreements, or honest `manual_relay` tagging.
- **Approach C (Rejected):** Expanding `handoff_packets` and MCP tool schemas. Violates the locked six-tool MCP contract.

## Data Model (`collab_entries`)

Append-only SQLite table (immutable via `BEFORE UPDATE` and `BEFORE DELETE` triggers, SHA-256 `content_hash`, `scope_id REFERENCES scopes(id) ON DELETE CASCADE`):

- `id`, `scope_id`, `task_id`, `kind` (`task_spec` | `agent_response` | `disagreement` | `founder_decision` | `execution_evidence`)
- `role` (`antigravity` | `chatgpt` | `gemini` | `founder`)
- `agent_name`, `relay_mode` (`manual_relay` | `local_ui` | `builder_session` | `mcp_tool`)
- `status` (`active` | `quarantined` | `proposed` | `approved` | `rejected` | `deferred` | `open` | `resolved_by_founder`)
- `ref_id` (optional target proposal/disagreement ID when a founder records a decision or resolves a disagreement)
- `payload_json`, `content_hash`, `created_at`

## Security & Honesty Controls

- Every write passes through `scanText()` (hard-blocks secrets; logs `collab_blocked` without storing raw secrets).
- `agent_response` and `disagreement` entries pass through `scanForPromptInjection()` (suspicious entries are saved as `quarantined` and excluded from active brief proposals).
- All CSRF origin checks and scope isolation checks (`assertScopeAccess`) apply automatically through `src/server.ts`.
- All actions append to the SHA-256 hash-chained `audit_events` ledger.
- Exported Markdown briefs explicitly note that pasted replies are manually relayed, retrieved memory is untrusted data, and a passing test is not proof of every acceptance criterion.

## Deferred Post-v0.1

- Automated MCP/API handoff relays between agents.
- Direct provider polling or streaming multi-agent chat rooms.
- Multi-user authentication and cryptographic agent identity signatures.
- Automated conflict resolution or autonomous model routing.
