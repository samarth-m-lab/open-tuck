import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assertScopeAccess,
  AuthenticationRequiredError,
  createLocalPrincipal,
  requirePrincipal,
  ScopeAccessDeniedError,
  type Principal
} from "../src/authz.js";
import { createOpenTuckServer } from "../src/server.js";
import { Store } from "../src/store.js";

test("requirePrincipal rejects null, undefined, blank subject, and malformed scopeIds", () => {
  assert.throws(() => requirePrincipal(null), AuthenticationRequiredError);
  assert.throws(() => requirePrincipal(undefined), AuthenticationRequiredError);
  assert.throws(() => requirePrincipal({ subject: "  ", kind: "user", scopeIds: ["a"] }), AuthenticationRequiredError);
  assert.throws(
    () => requirePrincipal({ subject: "u1", kind: "user", scopeIds: "a" as unknown as string[] }),
    AuthenticationRequiredError
  );
  assert.throws(
    () => requirePrincipal({ subject: "u1", kind: "user", scopeIds: [""] }),
    AuthenticationRequiredError
  );
});

test("assertScopeAccess enforces deny-by-default scope authorization", () => {
  const local = createLocalPrincipal(["alpha", "beta", "alpha"]);
  assert.deepEqual(local.scopeIds, ["alpha", "beta"]);
  assert.doesNotThrow(() => assertScopeAccess(local, "alpha"));
  assert.throws(() => assertScopeAccess(local, "gamma"), ScopeAccessDeniedError);
  assert.throws(() => assertScopeAccess(local, ""), ScopeAccessDeniedError);
});

test("injected remote principal restricts /api/scopes and every scoped endpoint with 401/403", async () => {
  const dir = mkdtempSync(join(tmpdir(), "opentuck-authz-test-"));
  const store = new Store(join(dir, "opentuck.db"), ["client-a", "client-b"]);
  store.save("client-a", "Alpha", "Client A secret note", "user");
  store.save("client-b", "Beta", "Client B secret note", "user");

  const app = createOpenTuckServer({
    store,
    host: "127.0.0.1",
    port: 0,
    resolvePrincipal: (req): Principal | null => {
      const auth = req.headers.authorization;
      if (auth === "Bearer token-a") return { subject: "user-a", kind: "user", scopeIds: ["client-a"] };
      return null;
    }
  });
  const info = await app.listen();

  try {
    // Missing auth -> 401
    assert.equal((await fetch(info.url + "/api/scopes")).status, 401);
    assert.equal((await fetch(info.url + "/api/memories?scope_id=client-a")).status, 401);

    // Valid token-a sees ONLY client-a
    const scopesRes = await fetch(info.url + "/api/scopes", {
      headers: { authorization: "Bearer token-a" }
    });
    assert.equal(scopesRes.status, 200);
    const scopesBody = (await scopesRes.json()) as { scopes: Array<{ id: string }> };
    assert.deepEqual(scopesBody.scopes.map(s => s.id), ["client-a"]);

    // Cross-scope access to client-b -> 403
    const crossMem = await fetch(info.url + "/api/memories?scope_id=client-b", {
      headers: { authorization: "Bearer token-a" }
    });
    assert.equal(crossMem.status, 403);

    const crossEv = await fetch(info.url + "/api/evidence?scope_id=client-b", {
      headers: { authorization: "Bearer token-a" }
    });
    assert.equal(crossEv.status, 403);

    const crossDispatch = await fetch(info.url + "/api/dispatch", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer token-a" },
      body: JSON.stringify({ scope_id: "client-b", prompt: "hello", destination_id: "sandbox" })
    });
    assert.equal(crossDispatch.status, 403);
  } finally {
    await app.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
