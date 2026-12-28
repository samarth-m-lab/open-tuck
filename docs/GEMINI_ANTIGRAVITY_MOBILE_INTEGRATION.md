# Gemini + Antigravity Integration Guide

**Status:** v0.1 local Antigravity setup is documented; live founder-device verification is pending. Gemini consumer mobile custom-MCP integration is not currently an available dependency for this India-based setup.

## Recommended integration

Use two distinct paths:

1. **Google Antigravity (desktop/IDE/CLI):** connect Open Tuck directly as a local stdio MCP server. This is the supported v0.1 path. Antigravity can call the six existing `vouch_*` tools against the same local SQLite workspace.
2. **Gemini consumer mobile app:** do not treat it as an MCP client for the local v0.1 server. Google's published Connected Apps requirements currently require the user to be in the United States, use a personal Google Account, and have Gemini Apps Activity/History enabled. Custom apps are added through Gemini web settings and then become available in the mobile app. These published requirements do not currently make this a viable integration path for a user in India.

A Gemini API key is a separate integration: it enables API calls from an application that you build, but it does not connect the consumer Gemini mobile app to Open Tuck or make the app use your API key. ChatGPT has a separate constraint too: OpenAI's current help says custom MCP server connections are available on Business and Enterprise/Edu workspaces, are configured on web, and do not connect directly to ChatGPT mobile. The user's current ChatGPT Go mobile app therefore cannot be treated as a direct custom-MCP client.

## 1. Connect Antigravity to local Open Tuck

### Prerequisites

- Open Tuck repository cloned locally.
- Node.js 20.19.0 or newer.
- Dependencies installed and TypeScript build completed.
- Antigravity desktop/IDE/CLI installed.
- A local Open Tuck database path and an explicit scope allowlist.

From the repository root:

```bash
npm install
npm run build
node dist/index.js doctor
```

Do not use `npx opentuck` until a release is published and verified. The repository currently documents the package as unpublished.

### Configure the MCP server

Antigravity supports custom MCP servers. Its current documentation identifies these config locations:

- Global: `~/.gemini/config/mcp_config.json`
- Workspace: `<workspace>/.agents/mcp_config.json`

The Antigravity app also provides an MCP configuration UI. Open the Agent panel's MCP Servers management, choose **View raw config**, and edit the config shown by your installed version. Prefer the UI if its location differs from the paths above.

Add the following entry under the existing top-level `mcpServers` object. Replace the example paths and scope names with real absolute paths on your machine:

```json
{
  "mcpServers": {
    "opentuck": {
      "command": "node",
      "args": [
        "/absolute/path/to/open-tuck/dist/index.js",
        "mcp"
      ],
      "env": {
        "OPENTUCK_DB": "/absolute/path/to/opentuck.db",
        "OPENTUCK_SCOPES": "project-a,project-b"
      }
    }
  }
}
```

Windows example paths use escaped backslashes in JSON, for example `C:\\Users\\you\\src\\open-tuck\\dist\\index.js`. Keep the database on the same machine as the local MCP process. Do not point this config at a network share or expose the local UI to the LAN as a shortcut.

If Antigravity cannot find Node, use the absolute path to the Node executable as `command`. Do not put API keys in this MCP config; the local stdio connection does not require a Gemini API key.

### Verify the connection

1. Fully restart Antigravity after saving the MCP config.
2. Confirm the `opentuck` server is connected and all six tools appear:
   - `vouch_list_scopes`
   - `vouch_recall`
   - `vouch_save`
   - `vouch_checkpoint`
   - `vouch_resume`
   - `vouch_flag_status`
3. Ask Antigravity to call `vouch_list_scopes`. Confirm it only lists the configured scopes.
4. Save a harmless test memory in a test scope, recall it, create a checkpoint, and resume it.
5. Confirm the Activity Ledger records the expected operations.
6. Remove the test memory/scope using the authenticated local UI/CLI if no longer needed.

**Verification status:** automated MCP protocol tests passing is not the same as a live Antigravity host test. Do not mark the host manually verified until the above steps pass on the founder's actual OS and Antigravity version.

## 2. Gemini mobile app: current constraint

Google's published help for custom Connected Apps says:
- the custom app must expose an MCP server URL;
- the custom app is added from Gemini web settings, not directly from the mobile app;
- the connected app then appears in Gemini mobile and web;
- the published eligibility requires a user in the United States, a personal Google Account, and Gemini Apps Activity/History enabled.

Official instructions: [Connect & manage custom apps for Gemini Apps](https://support.google.com/gemini/answer/17209137).

Because the current Open Tuck v0.1 server is local stdio and does not expose remote Streamable HTTP, it cannot be entered as the required MCP server URL. Do not expose the local stdio process to the public internet or port-forward the local workspace to make this work.

### Interim mobile workflow

Until a supported remote connection is available, use Gemini mobile for independent analysis only with information you deliberately choose to share. Treat manual copy/paste as outside Open Tuck's policy and audit boundary: direct prompts or attachments sent in Gemini bypass Open Tuck controls. Do not paste client-confidential, personal, secret, or otherwise restricted material into Gemini manually.

For cross-model work that must remain inside the Open Tuck governance boundary, use Antigravity as the Gemini-side agent connected over local MCP, and use the existing user-directed checkpoint/resume process. The mobile app is not part of that governed workflow yet.

## 3. Future cloud/mobile connection: separate, gated project

A future Gemini consumer Connected App would require a remote MCP endpoint using the transport and registration/authentication flow accepted by Gemini Apps. ChatGPT custom MCP also requires a remote HTTPS endpoint or supported Secure MCP Tunnel, and currently requires an eligible Business or Enterprise/Edu workspace for custom server connections. These are not small config changes to v0.1.

Before building it, Open Tuck would need a separately reviewed remote mode with at least:

- Streamable HTTP MCP transport; no public stdio exposure.
- Strong user authentication and per-user/per-project authorization.
- Explicit scope allowlists and tenant isolation.
- JIT policy checks and explicit user approval for every outbound model handoff.
- Rate limits, abuse controls, request-size limits, audit integrity and revocation.
- Secure secret storage, TLS, origin/CSRF protections where applicable, and a documented data-retention model.
- A clear distinction between events Open Tuck records and downstream Gemini processing/retention.

Keep this outside the locked local-first v0.1 contract. Do not add model routing, automatic provider failover, or silent background dispatch as part of this integration.

## 4. Architecture boundary

- **Open Tuck:** canonical project memory, task checkpoints, policy decisions and recorded audit events.
- **Antigravity:** local MCP client and development agent; can call the existing six tools.
- **Gemini mobile app:** independent consumer app; not connected to local Open Tuck in the current India-based setup.
- **Gemini API:** optional future provider adapter for a separately built application workflow; not a bridge into the consumer mobile app.
- **ChatGPT:** a separate MCP client integration. The current Go mobile app cannot directly connect to a custom MCP server. OpenAI's current custom-server workflow is web-only and requires an eligible Business or Enterprise/Edu workspace; a remote HTTPS endpoint or supported Secure MCP Tunnel is required. This remains future work, not a v0.1 capability.

The model/provider adapter and the coding-agent MCP adapter remain separate. The fact that Antigravity can call Open Tuck tools does not mean Open Tuck is invoking the Gemini API.

## Official references

- [OpenAI: Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)
- [Google Antigravity MCP documentation](https://antigravity.google/docs/mcp/)
- [Google Antigravity MCP configuration](https://antigravity.google/docs/mcp/?tab=cli)
- [Google Gemini Apps custom Connected Apps requirements and setup](https://support.google.com/gemini/answer/17209137)
