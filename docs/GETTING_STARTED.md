# Getting Started with Open Tuck (v0.1)

Open Tuck keeps your **Projects**, **Memories**, **Checkpoints**, and **Trust Evidence** organized locally on your computer, with local policy checks before prompts leave your device.

## What is local, what may leave, and what is not covered

- **Stays local by default:** SQLite database (`~/.opentuck/opentuck.db`), FTS5 search index, uploaded/extracted file text, versioned Checkpoints, and the SHA-256 hash-chained **Activity Ledger**.
- **May leave your device:** Only prompts and attached context you explicitly dispatch to a remote self-hosted or cloud API provider (OpenAI, Gemini, Anthropic) after passing Tuck Shield's **Privacy Review**.
- **Not covered (Boundary):** Text or files pasted directly into consumer web apps (ChatGPT, Claude, Gemini web UIs) bypass Open Tuck completely. Pattern-based scanning helps catch common PII and secrets, not every possible sensitive string. Open Tuck is not a compliance certification (SOC 2, ISO, GDPR, or DPDP).

## Requirements

- **Node.js:** `20.19.0` or newer (tested on Node 22).
- **OS:** Linux, macOS, and Windows are targeted. CI tests run on Ubuntu, macOS, and Windows runners; real desktop host verification (Claude Desktop, Cursor, Antigravity) should be completed on your machine before relying on it for client work.
- **Cost:** Free ($0/month). No account, credit card, or API key is required for the offline Policy Sandbox.

## Run locally (before npm publication)

The `opentuck` npm package is not yet published. Run from source today:

```bash
git clone https://github.com/samarth-m-lab/open-tuck.git
cd open-tuck
npm ci
npm run build
node dist/index.js ui
```

> **Note on npm 12+ and SQLite:** `better-sqlite3` uses native install scripts. If startup reports missing SQLite bindings, run `npm rebuild better-sqlite3` (or approve install scripts in your `package.json`: `"allowScripts": { "better-sqlite3": true }`).

Open `http://127.0.0.1:3141` in your browser. Open Tuck binds strictly to loopback (`127.0.0.1`) by default and refuses `0.0.0.0`.

## Your first five minutes (zero API key required)

1. **Welcome:** Read the local-first summary and boundary note, then click **Set up Open Tuck** (or **Explore a safe demo**).
2. **Choose how to start:** Pick **Try offline (Policy Sandbox)** for zero network calls and zero cost.
3. **Create your first Project:** Enter a plain-language name (for example, `Website Launch`). Each **Project** is a separate context boundary so notes never mix.
4. **Complete the guided checklist:** Save a **Memory**, recall it, create a **Checkpoint**, **Resume** it, inspect the **Activity Ledger**, and preview an **Evidence Report** (or click **Run harmless sample**).
5. **Reset demo data anytime:** If you created the explicit `sandbox-demo` sample project, **Reset demo** removes only that sample project and never deletes real projects.

## Connecting AI assistants vs. model APIs

These are two separate connections:

- **MCP host connection (tools):** Lets Claude Desktop, Cursor, or Antigravity call Open Tuck's six locked `vouch_*` tools over local `stdio`. See [MCP_COMPATIBILITY.md](MCP_COMPATIBILITY.md).
- **Model API connection (generation):** Optional API endpoints for dispatching prompts from the Open Tuck UI.
  - **Policy Sandbox:** Offline, zero network calls.
  - **Local model (Ollama, LM Studio, vLLM):** Stays on your device only when the URL points to loopback (`127.0.0.1` / `localhost`). Remote self-hosted URLs are external destinations.
  - **Cloud API (OpenAI, Gemini, Anthropic):** Uses separate API keys and API billing (not your consumer ChatGPT/Claude/Gemini web subscription).

## Core vocabulary

| Term | Plain-English meaning |
|---|---|
| **Project** | An isolated client or work boundary. |
| **Memory** | A saved fact, decision, or approved note inside one Project. |
| **Checkpoint** | A numbered, immutable snapshot of unfinished work. |
| **Resume** | Loading the latest explicit Checkpoint into a supported assistant. |
| **Privacy Review** | Inspecting what will leave your device and why before sending. |
| **Activity Ledger** | Append-only, hash-chained record of Open Tuck operations. |
| **Evidence Report** | Exportable summary of Activity Ledger events for a selected Project. |

## Backup, delete, and uninstall

- **Back up:** Stop Open Tuck, then copy `~/.opentuck/opentuck.db` (and `.keystore` if present without OS keychain).
- **Export:** Use **Export Evidence Report** in the UI or `node dist/index.js export --scope <project-id> --format md`.
- **Delete a Project:** Use the dashboard delete action (never exposed as an MCP tool).
- **Uninstall:** Remove the cloned folder and (only if you want all local data erased) delete `~/.opentuck/`.

## Next guides

- [MCP Compatibility Matrix](MCP_COMPATIBILITY.md)
- [Privacy and Data Lifecycle](PRIVACY_AND_DATA_LIFECYCLE.md)
- [Troubleshooting](TROUBLESHOOTING.md)
- [Security Policy](../SECURITY.md)
