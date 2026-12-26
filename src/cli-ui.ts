#!/usr/bin/env node
import { createOpenTuckServer } from "./server.js";
import { Store, expandDbPath, resolveDefaultDbPath } from "./store.js";

const rawScopes = process.env.OPENTUCK_SCOPES;
const scopes = rawScopes
  ? rawScopes.split(",").map(s => s.trim()).filter(Boolean)
  : ["demo-client"];
const dbPath = expandDbPath(process.env.OPENTUCK_DB ?? resolveDefaultDbPath());
const port = Number(process.env.OPENTUCK_PORT ?? "3141");
const host = process.env.OPENTUCK_HOST ?? "127.0.0.1";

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
