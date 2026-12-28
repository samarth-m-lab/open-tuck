# Troubleshooting (v0.1)

Exact common errors and how to recover safely.

## 1. Missing SQLite bindings (`better_sqlite3.node` / npm 12+)

**Symptom:** Startup fails with `Open Tuck's local SQLite addon (better-sqlite3) is not built for this Node.js version.` (or `Could not locate the bindings file`).

**Why:** On npm 12+, lifecycle install scripts are blocked by default unless explicitly allowed.

**Fix:**
- Run `npm rebuild better-sqlite3` inside the install folder, **or**
- Add `"allowScripts": { "better-sqlite3": true }` to your `package.json` and re-run `npm install`.

## 2. Unsupported Node.js version

**Symptom:** `doctor` reports Node version below `20.19.0`.

**Fix:** Upgrade to Node.js 20.19+ or Node.js 22 LTS (`node --version`), then rebuild `better-sqlite3`.

## 3. Port `3141` already in use

**Symptom:** `EADDRINUSE` when launching `node dist/index.js ui`.

**Fix:** Either stop the existing Open Tuck process or pass another loopback port via `--port 3142` (or `OPENTUCK_PORT=3142`).

## 4. Refused non-loopback host (`0.0.0.0`)

**Symptom:** Startup refuses to bind to `0.0.0.0`.

**Why:** Open Tuck v0.1 is loopback-only by default so your local SQLite projects are never silently exposed on your Wi-Fi/LAN. Keep `--host 127.0.0.1`.

## 5. Keychain unavailable or `.keystore` permission warning

**Symptom:** `doctor` warns that `.keystore` is group/world readable or OS keychain is unavailable.

**Fix:**
- On Linux/macOS: run `chmod 600 ~/.opentuck/.keystore`.
- Prefer setting `OPENAI_API_KEY` / `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` as environment variables instead of storing UI-entered keys.
- If you want to force file fallback on headless Linux, set `OPENTUCK_KEYCHAIN=off`.

## 6. MCP host does not show Open Tuck's 6 tools

**Fix:**
1. Confirm `node dist/index.js` has been built (`npm run build`).
2. Use the absolute path to `dist/index.js` in the host's MCP JSON config.
3. Click **Check MCP readiness** under **Providers & MCP** in the Open Tuck UI.
4. Fully quit and reopen the host app (Claude Desktop, Cursor, or Antigravity).
5. Confirm the scope you query is included in `OPENTUCK_SCOPES`.

## 7. Ledger integrity check fails

**Symptom:** `doctor` exits with code `1` reporting an audit hash-chain mismatch.

**Why:** `audit_events` is append-only; a mismatch indicates the SQLite file was modified externally or partially corrupted.

**Fix:** Stop Open Tuck, preserve a copy of the database file for review, and restore from your last verified backup.
