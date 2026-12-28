# Privacy and Data Lifecycle (v0.1)

This page describes where Open Tuck stores data, what may leave your computer, and how to delete or export it.

## Stored locally

- **Database:** `~/.opentuck/opentuck.db` (or the path in `OPENTUCK_DB`), using SQLite WAL mode with FTS5 full-text search.
- **Contents:** Projects, Memories, extracted attachment text, Checkpoints, lease metadata, chat messages (clean/redacted), provider configuration metadata, onboarding progress (`app_state`), and the append-only SHA-256 hash-chained **Activity Ledger**.
- **Blocked raw secrets:** When Tuck Shield blocks a detected secret, it records only metadata (scope, tier, action, decision), never the raw secret value.

## API key storage

- **Environment variables preferred:** `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY` are never written into SQLite.
- **Optional UI-entered keys:** Encrypted locally with AES-256-GCM before storage. The master key is stored in the native OS keychain when available (macOS Keychain, Linux `secret-tool`, or Windows DPAPI) unless `OPENTUCK_KEYCHAIN=off`, with a `0600` `.keystore` fallback beside the database file.
- **UI display:** Only a masked hint is returned to the UI; raw keys are never logged or returned after save.

## Provider boundaries

- **Policy Sandbox (offline):** Zero outbound network requests.
- **Local models (Ollama / LM Studio / vLLM):** On-device only when configured to loopback (`127.0.0.1` / `localhost`). Any remote self-hosted URL is treated as an external destination.
- **Cloud APIs (OpenAI / Gemini / Anthropic):** Outbound prompts pass through Tuck Shield first. Once sent to a cloud provider, that provider's own privacy and retention terms apply.
- **Connection health checks:** `testProviderConnection` performs metadata-only `GET /models` (or Ollama tags) requests with zero project content transmitted.

## Retention, backup, and deletion

- **Retention:** Local data stays on your disk until you delete it. Open Tuck has no cloud sync or telemetry in v0.1.
- **Backup:** Stop the app and copy `opentuck.db` (and `.keystore` if not using OS keychain).
- **Project deletion:** Dashboard-only (`purgeScope`); never exposed as an MCP tool.
- **Demo reset:** Clicking **Reset demo** removes only the explicit `sandbox-demo` sample project and leaves real projects intact.
- **Audit ledger:** Append-only SQLite triggers prevent silent `UPDATE` or `DELETE` inside `audit_events`.

## Known limitations

- **Governance boundary:** Covers only operations routed through Open Tuck and connected MCP tools. Direct browser pastes into ChatGPT, Claude, or Gemini web apps are not covered.
- **Pattern scanning:** Regex/heuristic scanners catch common PII and secret formats, not every sensitive phrase or proprietary document.
- **Local `owner_id`:** `vouch_checkpoint` accepts a caller-supplied `owner_id` for optimistic concurrency and lease hygiene, not authenticated multi-user identity.
- **No compliance certification:** Open Tuck is a workflow helper, not a SOC 2, ISO 27001, GDPR, or DPDP certification.
