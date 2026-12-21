import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConflictError, Store } from "../src/store.js";

function withTempStore<T>(scopes: string[], fn: (store: Store, dbPath: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), "opentuck-test-"));
  const dbPath = join(dir, "opentuck.db");
  const store = new Store(dbPath, scopes);
  try {
    return fn(store, dbPath);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test("cross-project scope isolation denies unauthorized scope access", () => {
  withTempStore(["client-a", "client-b"], store => {
    store.save("client-a", "Alpha plan", "Secret architecture note", "claude");

    assert.throws(() => store.save("client-c", "Oops", "nope", "user"), /Access denied/);
    assert.throws(() => store.recall("client-c", "Alpha"), /Access denied/);
    assert.throws(() => store.resume("client-c", "task-1"), /Access denied/);
    assert.throws(() => store.flagStatus("client-c", "task-1"), /Access denied/);
    assert.throws(() => store.exportEvidence("client-c"), /Access denied/);
    assert.throws(
      () =>
        store.checkpoint(
          {
            task_id: "task-1",
            scope_id: "client-c",
            goal: "Unauthorized",
            locked_decisions: [],
            last_completed: "",
            open_steps: [],
            artifacts: [],
            verification: ""
          },
          "agent-1",
          0
        ),
      /Access denied/
    );
  });
});

test("FTS5 recall is strictly constrained to the requested scope_id", () => {
  withTempStore(["client-a", "client-b"], store => {
    store.save("client-a", "Alpha launch", "Deploy phoenix milestone for client A", "claude");
    store.save("client-b", "Beta launch", "Deploy phoenix milestone for client B", "chatgpt");

    const alphaResults = store.recall("client-a", "phoenix");
    const betaResults = store.recall("client-b", "phoenix");

    assert.equal(alphaResults.length, 1);
    assert.equal(alphaResults[0].scope_id, "client-a");
    assert.match(alphaResults[0].content, /client A/);

    assert.equal(betaResults.length, 1);
    assert.equal(betaResults[0].scope_id, "client-b");
    assert.match(betaResults[0].content, /client B/);
  });
});

test("handoff packets are monotonic, immutable, and separate from task leases", () => {
  withTempStore(["client-a", "client-b"], (store, dbPath) => {
    const v1 = store.checkpoint(
      {
        task_id: "task-42",
        scope_id: "client-a",
        goal: "Ship v0.1",
        locked_decisions: ["SQLite + FTS5"],
        last_completed: "Schema created",
        open_steps: ["Add tests"],
        artifacts: ["src/store.ts"],
        verification: "pending"
      },
      "claude",
      0
    );
    assert.equal(v1.version, 1);

    // Same task_id in a different scope starts independently at version 1.
    const otherScopeV1 = store.checkpoint(
      {
        task_id: "task-42",
        scope_id: "client-b",
        goal: "Client B task",
        locked_decisions: [],
        last_completed: "",
        open_steps: [],
        artifacts: [],
        verification: ""
      },
      "cursor",
      0
    );
    assert.equal(otherScopeV1.version, 1);

    // Active lease from another owner rejects checkpoint with ConflictError (409).
    assert.throws(
      () =>
        store.checkpoint(
          {
            task_id: "task-42",
            scope_id: "client-a",
            goal: "Hijack",
            locked_decisions: [],
            last_completed: "",
            open_steps: [],
            artifacts: [],
            verification: ""
          },
          "chatgpt",
          1
        ),
      error => error instanceof ConflictError && error.statusCode === 409
    );

    // Wrong expected_version from lease owner rejects with ConflictError (409).
    assert.throws(
      () =>
        store.checkpoint(
          {
            task_id: "task-42",
            scope_id: "client-a",
            goal: "Stale write",
            locked_decisions: [],
            last_completed: "",
            open_steps: [],
            artifacts: [],
            verification: ""
          },
          "claude",
          0
        ),
      error => error instanceof ConflictError && error.statusCode === 409
    );

    // Valid next version from same owner increments monotonically.
    const v2 = store.checkpoint(
      {
        task_id: "task-42",
        scope_id: "client-a",
        goal: "Ship v0.1",
        locked_decisions: ["SQLite + FTS5"],
        last_completed: "Tests added",
        open_steps: [],
        artifacts: ["src/store.ts", "test/store.test.ts"],
        verification: "passed"
      },
      "claude",
      1,
      -1000 // expire immediately so another client can take over cleanly
    );
    assert.equal(v2.version, 2);

    // Once lease expires, another AI client can resume and write version 3.
    const v3 = store.checkpoint(
      {
        task_id: "task-42",
        scope_id: "client-a",
        goal: "Ship v0.1",
        locked_decisions: ["SQLite + FTS5"],
        last_completed: "Reviewed in ChatGPT",
        open_steps: [],
        artifacts: ["src/store.ts", "test/store.test.ts"],
        verification: "passed"
      },
      "chatgpt",
      2
    );
    assert.equal(v3.version, 3);
    assert.equal(store.resume("client-a", "task-42")?.version, 3);
    assert.equal(store.getLease("client-a", "task-42")?.active_client, "chatgpt");

    // Direct SQLite UPDATE/DELETE on handoff_packets is blocked by immutability triggers.
    const raw = new Database(dbPath);
    try {
      assert.throws(
        () => raw.prepare("UPDATE handoff_packets SET packet_json = '{}' WHERE version = 1").run(),
        /immutable/
      );
      assert.throws(
        () => raw.prepare("DELETE FROM handoff_packets WHERE version = 1").run(),
        /immutable/
      );
    } finally {
      raw.close();
    }
  });
});

test("audit_events are append-only, SHA-256 hash-chained, tamper-evident, and reconcile on export", () => {
  withTempStore(["client-a"], (store, dbPath) => {
    store.save("client-a", "Note 1", "Clean memory", "claude");
    store.recall("client-a", "Clean");

    const before = store.verifyAuditChain();
    assert.equal(before.valid, true);
    assert.ok(before.count >= 3);

    const exported = store.exportEvidence("client-a");
    assert.equal(exported.chain_valid, true);
    assert.equal(exported.total_events, exported.events.length);

    // Append-only triggers block UPDATE and DELETE directly in SQLite.
    const raw = new Database(dbPath);
    try {
      assert.throws(
        () => raw.prepare("UPDATE audit_events SET action = 'tampered' WHERE seq = 1").run(),
        /append-only/
      );
      assert.throws(
        () => raw.prepare("DELETE FROM audit_events WHERE seq = 1").run(),
        /append-only/
      );

      // Even if a malicious actor drops the trigger and modifies a row, hash verification detects it.
      raw.exec("DROP TRIGGER audit_events_no_update");
      raw.prepare("UPDATE audit_events SET action = 'tampered' WHERE seq = 2").run();
    } finally {
      raw.close();
    }

    const after = store.verifyAuditChain();
    assert.equal(after.valid, false);
    assert.equal(after.brokenAtSeq, 2);
  });
});

test("dashboard-only purgeMemory removes memory and FTS5 entry within scope only", () => {
  withTempStore(["client-a", "client-b"], store => {
    const a = store.save("client-a", "Temp note", "ephemeral keyword", "claude");
    store.save("client-b", "Other note", "ephemeral keyword", "claude");

    // Cannot purge across scope.
    assert.equal(store.purgeMemory("client-b", a.id), false);
    assert.equal(store.recall("client-a", "ephemeral").length, 1);

    assert.equal(store.purgeMemory("client-a", a.id), true);
    assert.equal(store.recall("client-a", "ephemeral").length, 0);
    assert.equal(store.recall("client-b", "ephemeral").length, 1);
  });
});
