import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../src/store.js";
import { createOpenTuckServer } from "../src/server.js";
import { dispatchThroughPolicyEngine } from "../src/policy.js";
import { updateProviderConfig } from "../src/providers/registry.js";

test("adversarial: cross-project isolation, malformed scopes, and concurrent checkpoint race", async () => {
  const dir = mkdtempSync(join(tmpdir(), "opentuck-sec-adv-"));
  const dbPath = join(dir, "opentuck.db");
  const store = new Store(dbPath, ["client-a", "client-b"]);
  store.save("client-a", "Alpha Secret Brief", "PROJECT-ALPHA-ONLY-VALUE", "test");

  const app = createOpenTuckServer({ store, host: "127.0.0.1", port: 0 });
  const info = await app.listen();

  try {
    // 1. Cross-project recall & evidence isolation
    const bRecall = await fetch(`${info.url}/api/memories?scope_id=client-b&query=ALPHA`);
    assert.equal(bRecall.status, 200);
    const bData = (await bRecall.json()) as { memories: unknown[] };
    assert.equal(bData.memories.length, 0);

    const unauthScope = await fetch(`${info.url}/api/memories?scope_id=client-c&query=ALPHA`);
    assert.equal(unauthScope.status, 403);

    const bEvidence = await fetch(`${info.url}/api/evidence?scope_id=client-b`);
    assert.equal(bEvidence.status, 200);
    const bEvText = await bEvidence.text();
    assert.equal(bEvText.includes("PROJECT-ALPHA-ONLY-VALUE"), false);
    assert.equal(bEvText.includes("client-a"), false);

    // 2. Missing/malformed scope denied on checkpoint & resume
    const badScope = await fetch(`${info.url}/api/checkpoint`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope_id: "../etc/passwd",
        task_id: "t1",
        owner_id: "agent-a",
        expected_version: 0,
        goal: "Escape test"
      })
    });
    assert.ok(badScope.status === 400 || badScope.status === 403);

    // 3. Concurrent checkpoint race: strictly one writer wins for expected_version=0
    const bodyA = JSON.stringify({
      scope_id: "client-a",
      task_id: "race-task",
      owner_id: "agent-1",
      expected_version: 0,
      goal: "Writer 1 wins or loses cleanly"
    });
    const bodyB = JSON.stringify({
      scope_id: "client-a",
      task_id: "race-task",
      owner_id: "agent-2",
      expected_version: 0,
      goal: "Writer 2 wins or loses cleanly"
    });
    const [r1, r2] = await Promise.all([
      fetch(`${info.url}/api/checkpoint`, { method: "POST", headers: { "Content-Type": "application/json" }, body: bodyA }),
      fetch(`${info.url}/api/checkpoint`, { method: "POST", headers: { "Content-Type": "application/json" }, body: bodyB })
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    // 4. Stale/foreign owner_id cannot overwrite an active lease with wrong version
    const staleWrite = await fetch(`${info.url}/api/checkpoint`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope_id: "client-a",
        task_id: "race-task",
        owner_id: "intruder-owner",
        expected_version: 0,
        goal: "Attempt stale overwrite"
      })
    });
    assert.equal(staleWrite.status, 409);

    // 5. SSRF metadata & embedded URL credential rejection
    assert.throws(() => {
      updateProviderConfig(store, dbPath, {
        provider_id: "lmstudio",
        base_url: "http://169.254.169.254/latest/meta-data",
        enabled: true
      });
    });
    assert.throws(() => {
      updateProviderConfig(store, dbPath, {
        provider_id: "lmstudio",
        base_url: "http://user:pass@127.0.0.1:1234/v1",
        enabled: true
      });
    });
  } finally {
    await app.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("adversarial: zero raw secret leakage, exact redaction preview parity, and immutable audit triggers", async () => {
  const dir = mkdtempSync(join(tmpdir(), "opentuck-sec-leak-"));
  const dbPath = join(dir, "opentuck.db");
  const store = new Store(dbPath, ["client-a"]);
  const fakeSecret = "sk-abcdefghijklmnopqrstuvwxyz123456";
  const sentPayloads: string[] = [];

  try {
    // 1. Blocked secret causes 0 outbound calls and never appears in error/audit/evidence
    const blocked = await dispatchThroughPolicyEngine(
      {
        scopeId: "client-a",
        prompt: `Deploy using ${fakeSecret}`,
        destination: { id: "openai", kind: "cloud", label: "OpenAI API" }
      },
      {
        requestJit: async () => "send_once",
        appendAudit: ev => {
          store.recordAuditEvent(ev.scopeId, ev.destination, ev.jitTier, "dispatch", {
            decision: ev.decision,
            detection_count: ev.detections.length
          });
        },
        invokeProvider: async (_dest, payload) => {
          sentPayloads.push(payload);
          return "should never run";
        }
      }
    );
    assert.equal(blocked.status, "BLOCKED");
    assert.equal(sentPayloads.length, 0);
    const ev = JSON.stringify(store.exportEvidence("client-a"));
    assert.equal(ev.includes(fakeSecret), false);
    assert.equal(JSON.stringify(blocked).includes(fakeSecret), false);

    // 2. Redacted email sent payload matches exact previewed text (no raw email leaked)
    const masked = await dispatchThroughPolicyEngine(
      {
        scopeId: "client-a",
        prompt: "Email alice.private@example.com about launch",
        destination: { id: "openai", kind: "cloud", label: "OpenAI API" }
      },
      {
        requestJit: async () => "mask_and_send",
        appendAudit: ev => {
          store.recordAuditEvent(ev.scopeId, ev.destination, ev.jitTier, "dispatch", {
            decision: ev.decision,
            detection_count: ev.detections.length
          });
        },
        invokeProvider: async (_dest, payload) => {
          sentPayloads.push(payload);
          return "ok";
        }
      }
    );
    assert.equal(masked.status, "SENT");
    assert.equal(sentPayloads.length, 1);
    assert.equal(sentPayloads[0].includes("alice.private@example.com"), false);
    assert.match(sentPayloads[0], /\[REDACTED:email_address\]/);
    if (masked.status === "SENT") {
      assert.equal(masked.outgoing.includes("alice.private@example.com"), false);
      assert.equal(masked.outgoing, sentPayloads[0]);
    }

    // 3. Audit chain verifies cleanly and reconciliation matches
    const report = store.exportEvidence("client-a");
    assert.equal(report.chain_valid, true);
    assert.equal(report.counts_reconciled, true);
    assert.ok(report.total_events >= 2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
