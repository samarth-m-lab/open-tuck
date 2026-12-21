import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createOpenTuckServer } from "../src/server.js";
import { Store } from "../src/store.js";
import type { OpenTuckServerOptions } from "../src/server.js";

async function withServer<T>(
  scopes: string[],
  fn: (ctx: {
    url: string;
    store: Store;
    getProviderCalls: () => Array<{ dest: string; payload: string }>;
  }) => Promise<T>,
  resolvePrincipal?: OpenTuckServerOptions["resolvePrincipal"]
): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), "opentuck-ui-test-"));
  const store = new Store(join(dir, "opentuck.db"), scopes);
  const calls: Array<{ dest: string; payload: string }> = [];
  const app = createOpenTuckServer({
    store,
    host: "127.0.0.1",
    port: 0,
    resolvePrincipal,
    invokeProvider: async (destination, payload) => {
      calls.push({ dest: destination.id, payload });
      return "ok:" + destination.id;
    }
  });
  const info = await app.listen();
  try {
    return await fn({ url: info.url, store, getProviderCalls: () => calls });
  } finally {
    await app.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test("refuses to bind Open Tuck UI to non-loopback host 0.0.0.0", () => {
  const dir = mkdtempSync(join(tmpdir(), "opentuck-bind-test-"));
  const store = new Store(join(dir, "opentuck.db"), ["demo"]);
  try {
    assert.throws(
      () => createOpenTuckServer({ store, host: "0.0.0.0", port: 0 }),
      /non-loopback/
    );
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});


test("API rejects missing trusted principal even when caller supplies an allowed scope", async () => {
  await withServer(
    ["client-a"],
    async ({ url }) => {
      const scopes = await fetch(url + "/api/scopes");
      assert.equal(scopes.status, 401);

      const recall = await fetch(url + "/api/memories?scope_id=client-a");
      assert.equal(recall.status, 401);

      const save = await fetch(url + "/api/memories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scope_id: "client-a",
          title: "Unauthenticated write",
          content: "This must not be stored."
        })
      });
      assert.equal(save.status, 401);

      const remove = await fetch(url + "/api/memories/not-real?scope_id=client-a", {
        method: "DELETE"
      });
      assert.equal(remove.status, 401);

      const checkpoint = await fetch(url + "/api/checkpoint", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scope_id: "client-a",
          task_id: "task-auth",
          owner_id: "attacker-selected",
          expected_version: 0,
          goal: "Must be denied"
        })
      });
      assert.equal(checkpoint.status, 401);

      const resume = await fetch(url + "/api/resume?scope_id=client-a&task_id=task-auth");
      assert.equal(resume.status, 401);

      const evidence = await fetch(url + "/api/evidence?scope_id=client-a");
      assert.equal(evidence.status, 401);

      const dispatch = await fetch(url + "/api/dispatch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scope_id: "client-a",
          prompt: "Must be denied",
          destination_type: "local"
        })
      });
      assert.equal(dispatch.status, 401);
    },
    () => null
  );
});

test("API enforces per-principal scope grants, not caller-selected scope IDs", async () => {
  await withServer(
    ["client-a", "client-b"],
    async ({ url }) => {
      const scopes = (await (await fetch(url + "/api/scopes")).json()) as {
        scopes: Array<{ id: string }>;
      };
      assert.deepEqual(scopes.scopes.map(scope => scope.id), ["client-a"]);

      const allowed = await fetch(url + "/api/memories?scope_id=client-a");
      assert.equal(allowed.status, 200);

      const denied = await fetch(url + "/api/memories?scope_id=client-b");
      assert.equal(denied.status, 403);
    },
    () => ({ subject: "user-1", kind: "user", scopeIds: ["client-a"] })
  );
});

test("serves beginner-friendly workspace UI with Simple/Developer toggle", async () => {
  await withServer(["client-a"], async ({ url }) => {
    const res = await fetch(url + "/");
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Simple view/);
    assert.match(html, /Developer details/);
    assert.match(html, /See what gets sent/);
    assert.match(html, /What we spotted/);
  });
});

test("API enforces scope isolation, FTS5 recall, secret block on save, and dashboard-only delete", async () => {
  await withServer(["client-a", "client-b"], async ({ url }) => {
    // Unauthorized scope denied with 403
    const denied = await fetch(url + "/api/memories?scope_id=client-z");
    assert.equal(denied.status, 403);

    // Save clean note in client-a
    const savedRes = await fetch(url + "/api/memories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scope_id: "client-a",
        title: "Friday launch",
        content: "Review nebula checklist before shipping"
      })
    });
    assert.equal(savedRes.status, 201);
    const saved = (await savedRes.json()) as { id: string };

    // FTS5 recall scoped strictly
    const recallA = (await (await fetch(url + "/api/memories?scope_id=client-a&query=nebula")).json()) as {
      memories: Array<{ id: string }>;
    };
    const recallB = (await (await fetch(url + "/api/memories?scope_id=client-b&query=nebula")).json()) as {
      memories: Array<{ id: string }>;
    };
    assert.equal(recallA.memories.length, 1);
    assert.equal(recallB.memories.length, 0);

    // Save containing secret is blocked and returns 400
    const badSave = await fetch(url + "/api/memories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scope_id: "client-a",
        title: "Leaked key",
        content: "api_key=abcdefghijklmnopqrstuvwxyz123456"
      })
    });
    assert.equal(badSave.status, 400);

    // Dashboard-only delete removes memory within its scope only
    const wrongScopeDel = await fetch(url + `/api/memories/${saved.id}?scope_id=client-b`, {
      method: "DELETE"
    });
    assert.equal(wrongScopeDel.status, 404);
    const okDel = await fetch(url + `/api/memories/${saved.id}?scope_id=client-a`, {
      method: "DELETE"
    });
    assert.equal(okDel.status, 200);
  });
});

test("/api/dispatch routes strictly through policy chokepoint with zero raw secret leakage", async () => {
  await withServer(["client-a"], async ({ url, getProviderCalls }) => {
    // 1. Clean local request -> SENT (Tier 1)
    const localRes = await fetch(url + "/api/dispatch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scope_id: "client-a",
        prompt: "Draft a launch checklist.",
        destination_type: "local"
      })
    });
    assert.equal(localRes.status, 200);
    const localData = (await localRes.json()) as { status: string; jitTier: string };
    assert.equal(localData.status, "SENT");
    assert.equal(localData.jitTier, "tier_1_ambient");

    // 2. Email to cloud -> REDACT (Tier 2)
    const emailRes = await fetch(url + "/api/dispatch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scope_id: "client-a",
        prompt: "Email jane@example.com with the update.",
        destination_type: "cloud"
      })
    });
    assert.equal(emailRes.status, 200);
    const emailData = (await emailRes.json()) as { status: string; outgoing: string; jitTier: string };
    assert.equal(emailData.status, "SENT");
    assert.equal(emailData.jitTier, "tier_2_auto_handled");
    assert.match(emailData.outgoing, /\[REDACTED:email_address\]/);
    assert.doesNotMatch(emailData.outgoing, /jane@example\.com/);

    // 3. Hard BLOCK secret to cloud even with send_once -> 403, 0 extra provider calls, no raw secret in evidence
    const callsBeforeBlock = getProviderCalls().length;
    const secret = "ghp_1234567890abcdefghij1234567890";
    const blockRes = await fetch(url + "/api/dispatch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scope_id: "client-a",
        prompt: `Deploy using ${secret}`,
        destination_type: "cloud",
        jit_decision: "send_once"
      })
    });
    assert.equal(blockRes.status, 403);
    assert.equal(getProviderCalls().length, callsBeforeBlock);

    const evidenceText = await (await fetch(url + "/api/evidence?scope_id=client-a")).text();
    const evidence = JSON.parse(evidenceText) as {
      chain_valid: boolean;
      total_events: number;
      events: unknown[];
    };
    assert.equal(evidence.chain_valid, true);
    assert.equal(evidence.total_events, evidence.events.length);
    assert.doesNotMatch(evidenceText, new RegExp(secret));
  });
});

test("/api/checkpoint returns 409 conflict on stale lease/version and /api/resume returns latest", async () => {
  await withServer(["client-a"], async ({ url }) => {
    const v1Res = await fetch(url + "/api/checkpoint", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scope_id: "client-a",
        task_id: "task-9",
        owner_id: "claude",
        expected_version: 0,
        goal: "Ship calm UI"
      })
    });
    assert.equal(v1Res.status, 201);

    const conflictRes = await fetch(url + "/api/checkpoint", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scope_id: "client-a",
        task_id: "task-9",
        owner_id: "chatgpt",
        expected_version: 1,
        goal: "Competing write"
      })
    });
    assert.equal(conflictRes.status, 409);

    const resumed = (await (await fetch(url + "/api/resume?scope_id=client-a&task_id=task-9")).json()) as {
      packet: { version: number; goal: string };
      lease: { active_client: string };
    };
    assert.equal(resumed.packet.version, 1);
    assert.equal(resumed.packet.goal, "Ship calm UI");
    assert.equal(resumed.lease.active_client, "claude");
  });
});
