#!/usr/bin/env node
import { createOpenTuckServer } from "./server.js";
import { Store, expandDbPath, resolveDefaultDbPath } from "./store.js";

const args = process.argv.slice(2);
const getFlag = (name: string): string | undefined => {
  const idx = args.indexOf(name);
  if (idx !== -1 && args[idx + 1]) return args[idx + 1];
  return undefined;
};

if (args.includes("--help") || args.includes("-h")) {
  console.log(`Open Tuck Local Workspace UI (v0.1.0)
Usage:
  opentuck-ui [options]

Options:
  --db <path>        SQLite database path (default: ~/.opentuck/opentuck.db)
  --scopes <a,b,c>   Comma-separated project scopes allowlist
  --port <num>       UI port (default: 3141)
  --host <addr>      UI loopback host (default: 127.0.0.1)
  -h, --help         Show this help message`);
  process.exit(0);
}

const rawScopes = getFlag("--scopes") ?? process.env.OPENTUCK_SCOPES;
const scopes = rawScopes
  ? rawScopes.split(",").map(s => s.trim()).filter(Boolean)
  : ["demo-client"];
const dbPath = expandDbPath(getFlag("--db") ?? process.env.OPENTUCK_DB ?? resolveDefaultDbPath());
const port = Number(getFlag("--port") ?? process.env.OPENTUCK_PORT ?? "3141");
const host = getFlag("--host") ?? process.env.OPENTUCK_HOST ?? "127.0.0.1";

const store = new Store(dbPath, scopes, { loadPersistedScopes: true });
const app = createOpenTuckServer({
  store,
  dbPath,
  host,
  port: Number.isFinite(port) ? port : 3141
});

const info = await app.listen();
console.log(`Open Tuck local workspace running at ${info.url}`);
console.log(`Database: ${dbPath}`);
console.log(`Scopes: ${store.listScopes().map(s => s.id).join(", ")}`);

const shutdown = async () => {
  await app.close();
  store.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
