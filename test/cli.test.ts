import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { Store } from "../src/store.js";

const CLI_BIN = join(process.cwd(), "dist", "index.js");
const UI_BIN = join(process.cwd(), "dist", "cli-ui.js");

function runCli(bin: string, args: string[], env: Record<string, string | undefined> = {}) {
  return spawnSync(process.execPath, [bin, ...args], {
    encoding: "utf8",
    env: { ...process.env, ...env }
  });
}

test("CLI supports --version, --help, opentuck-ui --help, and rejects unknown subcommands", () => {
  const ver = runCli(CLI_BIN, ["--version"]);
  assert.equal(ver.status, 0);
  assert.equal(ver.stdout.trim(), "0.1.0");

  const help = runCli(CLI_BIN, ["--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /opentuck doctor/);
  assert.match(help.stdout, /opentuck export/);

  const uiHelp = runCli(UI_BIN, ["--help"]);
  assert.equal(uiHelp.status, 0);
  assert.match(uiHelp.stdout, /--db <path>/);
  assert.match(uiHelp.stdout, /--port <num>/);

  const bad = runCli(CLI_BIN, ["nonexistent-cmd"]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unknown subcommand/);
});

test("doctor reports healthy status and exits 1 on tampered audit chain or permissive keystore", () => {
  const dir = mkdtempSync(join(tmpdir(), "opentuck-cli-doctor-"));
  const dbPath = join(dir, "opentuck.db");
  try {
    const store = new Store(dbPath, ["client-a"]);
    store.save("client-a", "Note", "Initial context", "user");
    store.close();

    const ok = runCli(CLI_BIN, ["doctor", "--db", dbPath, "--scopes", "client-a"]);
    assert.equal(ok.status, 0, ok.stderr);
    const report = JSON.parse(ok.stdout) as {
      healthy: boolean;
      node_ok: boolean;
      fts5_available: boolean;
      audit_chain_valid: boolean;
      keystore: { exists: boolean; world_or_group_readable: boolean };
    };
    assert.equal(report.healthy, true);
    assert.equal(report.node_ok, true);
    assert.equal(report.fts5_available, true);
    assert.equal(report.audit_chain_valid, true);
    assert.equal(report.keystore.exists, false);

    // Permissive .keystore must be flagged and cause exit code 1 (without leaking contents).
    const keyPath = join(dir, ".keystore");
    writeFileSync(keyPath, "a".repeat(64), { mode: 0o644 });
    chmodSync(keyPath, 0o644);
    const badKey = runCli(CLI_BIN, ["doctor", "--db", dbPath, "--scopes", "client-a"]);
    assert.equal(badKey.status, 1);
    assert.equal(badKey.stdout.includes("a".repeat(64)), false);
    const badKeyJson = JSON.parse(badKey.stdout) as { healthy: boolean; keystore: { world_or_group_readable: boolean } };
    assert.equal(badKeyJson.healthy, false);
    assert.equal(badKeyJson.keystore.world_or_group_readable, true);

    // Fix keystore mode, confirm append-only trigger blocks direct UPDATE,
    // then drop trigger to simulate offline database file tampering.
    chmodSync(keyPath, 0o600);
    const rawDb = new Database(dbPath);
    assert.throws(
      () => rawDb.prepare("UPDATE audit_events SET action = 'tampered' WHERE seq = 1").run(),
      /append-only/
    );
    rawDb.exec("DROP TRIGGER IF EXISTS audit_events_no_update");
    rawDb.prepare("UPDATE audit_events SET action = 'tampered' WHERE seq = 1").run();
    rawDb.close();

    const tampered = runCli(CLI_BIN, ["status", "--db", dbPath, "--scopes", "client-a"]);
    assert.equal(tampered.status, 1);
    const tamperedJson = JSON.parse(tampered.stdout) as { healthy: boolean; audit_chain_valid: boolean };
    assert.equal(tamperedJson.healthy, false);
    assert.equal(tamperedJson.audit_chain_valid, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("export outputs reconciled JSON and Markdown, enforces scope isolation, and gates founder-brief", () => {
  const dir = mkdtempSync(join(tmpdir(), "opentuck-cli-export-"));
  const dbPath = join(dir, "opentuck.db");
  try {
    const store = new Store(dbPath, ["client-a", "client-b"]);
    store.save("client-a", "Decision", "Keep local-first architecture", "user");
    store.save("client-b", "Other", "Isolated project B note", "user");
    store.close();

    // JSON export scoped to client-a only
    const jsonRes = runCli(CLI_BIN, ["export", "--db", dbPath, "--scopes", "client-a", "--scope", "client-a"]);
    assert.equal(jsonRes.status, 0, jsonRes.stderr);
    const ev = JSON.parse(jsonRes.stdout) as {
      scope_id: string;
      counts_reconciled: boolean;
      chain_valid: boolean;
      events: Array<{ scope_slug: string }>;
    };
    assert.equal(ev.scope_id, "client-a");
    assert.equal(ev.counts_reconciled, true);
    assert.equal(ev.chain_valid, true);
    assert.ok(ev.events.length > 0);
    assert.ok(ev.events.every(e => e.scope_slug === "client-a"));

    // Markdown export
    const mdRes = runCli(CLI_BIN, [
      "export",
      "--db",
      dbPath,
      "--scopes",
      "client-a",
      "--scope",
      "client-a",
      "--format",
      "md"
    ]);
    assert.equal(mdRes.status, 0, mdRes.stderr);
    assert.match(mdRes.stdout, /# Open Tuck Evidence Report: client-a/);
    assert.match(mdRes.stdout, /Counts reconciled:\*\* yes/);
    assert.match(mdRes.stdout, /Audit chain valid:\*\* yes/);
    assert.equal(mdRes.stdout.includes("\u2014"), false);

    // Cross-scope export denied
    const denied = runCli(CLI_BIN, ["export", "--db", dbPath, "--scopes", "client-a", "--scope", "client-b"]);
    assert.equal(denied.status, 1);
    assert.match(denied.stderr, /Access denied/);

    // Missing --scope rejected
    const missing = runCli(CLI_BIN, ["export", "--db", dbPath]);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /--scope/);

    // founder-brief gated behind OPENTUCK_MASTER_TUCK=1
    const gated = runCli(CLI_BIN, ["founder-brief", "--db", dbPath], { OPENTUCK_MASTER_TUCK: "" });
    assert.equal(gated.status, 1);
    assert.match(gated.stderr, /OPENTUCK_MASTER_TUCK=1/);

    const allowed = runCli(CLI_BIN, ["founder-brief", "--db", dbPath], { OPENTUCK_MASTER_TUCK: "1" });
    assert.equal(allowed.status, 0, allowed.stderr);
    const brief = JSON.parse(allowed.stdout) as { projects?: unknown[]; enabled?: boolean };
    assert.ok(brief && typeof brief === "object");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
