# MCP Compatibility Matrix (v0.1)

Open Tuck exposes six locked tools over **local `stdio` MCP transport**:
`tuck_list_scopes`, `tuck_recall`, `tuck_save`, `tuck_checkpoint`, `tuck_resume`, `tuck_flag_status`.

*(Breaking change: MCP tool identifiers were renamed from the prior `vouch_*` prefix to `tuck_*` to match the Open Tuck name. Update any existing prompts or host instructions that reference the old tool names.)*

> **Important:** Connecting an AI host over MCP is separate from adding a model API key in the Open Tuck UI. Adding an API key does not connect a consumer ChatGPT, Gemini, or Claude web app.

## Host compatibility matrix

| Host / Client | Transport | Automated protocol suite | Manual desktop host test | Config path hint | Known limitations |
|---|---|---|---|---|---|
| **Claude Desktop** | `stdio` | Passed (`test/mcp.test.ts`) | Pending founder/live check | macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`<br>Windows: `%APPDATA%\Claude\claude_desktop_config.json`<br>Linux: `~/.config/Claude/claude_desktop_config.json` (if supported) | Reads only scopes listed in `OPENTUCK_SCOPES`. Restart app fully after edits. |
| **Cursor** | `stdio` | Passed (`test/mcp.test.ts`) | Pending founder/live check | macOS/Linux: `~/.cursor/mcp.json`<br>Windows: `%USERPROFILE%\.cursor\mcp.json` | Restart or refresh MCP settings after saving. |
| **Antigravity** | `stdio` | Passed (`test/mcp.test.ts`) | Pending founder/live check | Settings > MCP Servers (Linux: `~/.gemini/antigravity/mcp_config.json`) | Remote Streamable HTTP is not in v0.1. |
| **Other stdio MCP hosts** | `stdio` | Passed (`test/mcp.test.ts`) | Varies by host | Host-specific MCP JSON config | Remote-only MCP hosts are not supported in v0.1. |

A host is marked **manually verified** only after an end-to-end live test on that host version and operating system.

## Minimal config snippet

```json
{
  "mcpServers": {
    "opentuck": {
      "command": "node",
      "args": ["/absolute/path/to/open-tuck/dist/index.js", "mcp"],
      "env": {
        "OPENTUCK_DB": "/absolute/path/to/opentuck.db",
        "OPENTUCK_SCOPES": "client-a,client-b"
      }
    }
  }
}
```

## Quick readiness check

1. Run `node dist/index.js doctor` to confirm Node version, SQLite FTS5, keystore permissions, and audit chain integrity.
2. In the Open Tuck UI (`Providers & MCP`), click **Check MCP readiness** (calls local `POST /api/mcp/selftest`).
3. Confirm the host detects all 6 `tuck_*` tools and test calling `tuck_list_scopes`.
4. Note on `owner_id`: `tuck_checkpoint` accepts a caller-supplied `owner_id` string to guard against accidental stale overwrites between local sessions. It is **not** authenticated cryptographic identity.

## Troubleshooting

- **Tools do not appear:** Fully quit and restart the host app after editing its JSON config.
- **Spawn / ENOENT error:** Verify `node` is on your `PATH` and use the absolute path to `dist/index.js`.
- **Scope denied:** Confirm the requested `scope_id` is listed in `OPENTUCK_SCOPES`.
