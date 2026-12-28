import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Store } from "../src/store.js";
import { createOpenTuckServer } from "../src/server.js";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "opentuck-onboarding-test-"));
}

test("onboarding state persists across SQLite restart and resetOnboardingDemo only deletes sandbox-demo", () => {
  const dir = makeTempDir();
  const dbPath = path.join(dir, "opentuck.db");
  try {
    const store1 = new Store(dbPath, ["default", "real-client"]);
    const initial = store1.getOnboardingState();
    assert.equal(initial.completed, false);
    assert.equal(initial.step, "welcome");

    store1.createScope({ id: "sandbox-demo", name: "Sample Sandbox Project" });
    store1.save("real-client", "Keep rules", "Keep real client notes untouched.", "test");
    store1.save("sandbox-demo", "Demo note", "Temporary demo note.", "test");
    store1.updateOnboardingState({
      mode: "sandbox",
      step: "task",
      created_scope_id: "sandbox-demo",
      checklist: { saved_memory: true, recalled_memory: true }
    });
    store1.close();

    // Restart from same DB file
    const store2 = new Store(dbPath, ["default", "real-client"]);
    const loaded = store2.getOnboardingState();
    assert.equal(loaded.mode, "sandbox");
    assert.equal(loaded.step, "task");
    assert.equal(loaded.created_scope_id, "sandbox-demo");
    assert.equal(loaded.checklist.saved_memory, true);
    assert.equal(loaded.checklist.recalled_memory, true);
    assert.equal(loaded.checklist.checkpointed, false);

    // Reset demo removes ONLY sandbox-demo, preserving real-client and its memory
    const reset = store2.resetOnboardingDemo();
    assert.equal(reset.deleted_demo, true);
    assert.equal(reset.onboarding.step, "welcome");
    assert.equal(reset.onboarding.completed, false);
    const scopeIds = store2.listScopes().map(s => s.id);
    assert.equal(scopeIds.includes("sandbox-demo"), false);
    assert.equal(scopeIds.includes("real-client"), true);
    const realMemories = store2.recall("real-client", "untouched");
    assert.equal(realMemories.length, 1);
    store2.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("first-run onboarding API supports full offline Sandbox workflow and blocks cross-origin CSRF", async () => {
  const dir = makeTempDir();
  const dbPath = path.join(dir, "opentuck.db");
  const store = new Store(dbPath, ["default"]);
  const app = createOpenTuckServer({ store, host: "127.0.0.1", port: 0 });
  const info = await app.listen();

  try {
    // 1. UI HTML includes accessible onboarding wizard and Setup guide button
    const htmlRes = await fetch(info.url);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /id="onboardingDialog"/);
    assert.match(html, /aria-labelledby="obTitle"/);
    assert.match(html, /id="openOnboardingBtn"/);
    assert.match(html, /Try offline \(Policy Sandbox\)/);
    assert.match(html, /not covered/);

    // 2. CSRF blocks cross-origin PATCH /api/onboarding and POST /api/onboarding/reset-demo
    const csrfPatch = await fetch(`${info.url}/api/onboarding`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
      body: JSON.stringify({ completed: true })
    });
    assert.equal(csrfPatch.status, 403);

    const csrfReset = await fetch(`${info.url}/api/onboarding/reset-demo`, {
      method: "POST",
      headers: { Origin: "https://evil.example" }
    });
    assert.equal(csrfReset.status, 403);

    // 3. Complete full offline workflow with zero API keys
    const startRes = await fetch(`${info.url}/api/onboarding`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "sandbox", step: "project" })
    });
    assert.equal(startRes.status, 200);

    const projRes = await fetch(`${info.url}/api/scopes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "first-launch", name: "First Launch" })
    });
    assert.equal(projRes.status, 201);

    const memRes = await fetch(`${info.url}/api/memories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope_id: "first-launch", title: "Sandbox rule", content: "Offline sandbox works." })
    });
    assert.equal(memRes.status, 201);

    const recallRes = await fetch(`${info.url}/api/memories?scope_id=first-launch&query=sandbox`);
    assert.equal(recallRes.status, 200);
    const recallData = (await recallRes.json()) as { memories: Array<{ content: string }> };
    assert.equal(recallData.memories.length, 1);

    const cpRes = await fetch(`${info.url}/api/checkpoint`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope_id: "first-launch",
        task_id: "task-1",
        owner_id: "ui-onboarding",
        expected_version: 0,
        goal: "Complete onboarding",
        locked_decisions: ["Stay local-first"]
      })
    });
    assert.equal(cpRes.status, 201);

    const resumeRes = await fetch(`${info.url}/api/resume?scope_id=first-launch&task_id=task-1`);
    assert.equal(resumeRes.status, 200);

    const evRes = await fetch(`${info.url}/api/evidence?scope_id=first-launch`);
    assert.equal(evRes.status, 200);
    const evData = (await evRes.json()) as { chain_valid: boolean; counts_reconciled: boolean };
    assert.equal(evData.chain_valid, true);
    assert.equal(evData.counts_reconciled, true);

    const doneRes = await fetch(`${info.url}/api/onboarding`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        completed: true,
        step: "done",
        created_scope_id: "first-launch",
        checklist: {
          saved_memory: true,
          recalled_memory: true,
          checkpointed: true,
          resumed: true,
          viewed_ledger: true,
          viewed_report: true
        }
      })
    });
    assert.equal(doneRes.status, 200);
    const doneData = (await doneRes.json()) as { onboarding: { completed: boolean; step: string } };
    assert.equal(doneData.onboarding.completed, true);
    assert.equal(doneData.onboarding.step, "done");
  } finally {
    await app.close();
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
