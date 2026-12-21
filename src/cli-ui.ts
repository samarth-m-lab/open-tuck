#!/usr/bin/env node
import { createOpenTuckServer } from "./server.js";
import { Store, resolveDefaultDbPath } from "./store.js";

const scopes = (process.env.OPENTUCK_SCOPES ?? "demo-client").split(",");
const dbPath = process.env.OPENTUCK_DB ?? resolveDefaultDbPath();
const port = Number(process.env.OPENTUCK_PORT ?? "3141");
const host = process.env.OPENTUCK_HOST ?? "127.0.0.1";

const store = new Store(dbPath, scopes);
const app = createOpenTuckServer({
  store,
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
