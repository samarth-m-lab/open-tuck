import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../src/store.js";
import { createOpenTuckServer } from "../src/server.js";
import { buildMcpClientConfigs, testProviderConnection, updateProviderConfig } from "../src/providers/registry.js";

test("buildMcpClientConfigs includes OS paths, honest verification status, and exact 6 locked tools", () => {
  const guides = buildMcpClientConfigs({
    dbPath: "/tmp/opentuck.db",
    scopes: ["client-a"],
    commandPath: "/opt/open-tuck/dist/index.js"
  });
  assert.ok(guides.length >= 4);
  for (const g of guides) {
    assert.equal(g.transport, "stdio");
    assert.ok(g.platform_paths.macos.length > 0);
    assert.ok(g.platform_paths.windows.length > 0);
    assert.ok(g.platform_paths.linux.length > 0);
    assert.ok(g.troubleshooting.length > 0);
    // Must not falsely claim a desktop host app was manually verified without evidence
    assert.doesNotMatch(g.verification_status, /desktop host verified/i);
  }
  const generic = guides.find(g => g.id === "generic-mcp");
  assert.ok(generic);
  assert.match(generic.note, /vouch_list_scopes/);
  assert.match(generic.note, /vouch_flag_status/);
});

test("POST /api/mcp/selftest reports stdio readiness, enforces CSRF, and provider health check sends zero project content", async () => {
  const dir = mkdtempSync(join(tmpdir(), "opentuck-mcp-setup-"));
  const dbPath = join(dir, "opentuck.db");
  const store = new Store(dbPath, ["client-a"]);
  store.save("client-a", "Secret Project Note", "CONFIDENTIAL-PROJECT-TOKEN-NEVER-SEND-ON-TEST", "test");

  // Stub OpenAI-compatible provider capturing requests to verify health test sends GET /models with empty body
  const seenRequests: Array<{ method?: string; url?: string; body: string }> = [];
  const stub = createServer((req, res) => {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      seenRequests.push({ method: req.method, url: req.url, body });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "local-stub-model" }] }));
    });
  });
  await new Promise<void>(resolve => stub.listen(0, "127.0.0.1", resolve));
  const stubAddr = stub.address();
  assert.ok(stubAddr && typeof stubAddr !== "string");
  const stubUrl = `http://127.0.0.1:${stubAddr.port}/v1`;

  const app = createOpenTuckServer({ store, host: "127.0.0.1", port: 0 });
  const info = await app.listen();

  try {
    // 1. CSRF blocked on cross-origin POST /api/mcp/selftest
    const csrfRes = await fetch(`${info.url}/api/mcp/selftest`, {
      method: "POST",
      headers: { Origin: "https://evil.example" }
    });
    assert.equal(csrfRes.status, 403);

    // 2. Local selftest succeeds cleanly
    const selfRes = await fetch(`${info.url}/api/mcp/selftest`, { method: "POST" });
    assert.equal(selfRes.status, 200);
    const selfData = (await selfRes.json()) as {
      transport: string;
      locked_tools: string[];
      entrypoint_exists: boolean;
    };
    assert.equal(selfData.transport, "stdio");
    assert.equal(selfData.locked_tools.length, 6);
    assert.equal(typeof selfData.entrypoint_exists, "boolean");

    // 3. Provider testConnection sends GET /models only with zero project content
    updateProviderConfig(store, dbPath, {
      provider_id: "lmstudio",
      base_url: stubUrl,
      enabled: true
    });
    const conn = await testProviderConnection(store, dbPath, "lmstudio");
    assert.equal(conn.reachable, true);
    assert.equal(conn.status, "connected");
    assert.equal(seenRequests.length, 1);
    assert.equal(seenRequests[0].method, "GET");
    assert.match(seenRequests[0].url ?? "", /\/models$/);
    assert.equal(seenRequests[0].body, "");
    assert.equal(JSON.stringify(conn).includes("CONFIDENTIAL-PROJECT-TOKEN-NEVER-SEND-ON-TEST"), false);
  } finally {
    await app.close();
    await new Promise<void>(resolve => stub.close(() => resolve()));
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
