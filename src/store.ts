import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

export type MemoryRow = {
  id: string; scope_id: string; title: string; content: string;
  source: string; created_at: string; updated_at: string;
};

export type Packet = {
  task_id: string; scope_id: string; version: number; goal: string;
  locked_decisions: string[]; last_completed: string; open_steps: string[];
  artifacts: string[]; verification: string; created_at: string;
};

export class Store {
  private db: Database.Database;
  private scopes: string[];

  constructor(path: string, scopes: string[]) {
    const absolute = resolve(path);
    mkdirSync(dirname(absolute), { recursive: true });
    this.db = new Database(absolute);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.scopes = [...new Set(scopes.map(s => s.trim()).filter(Boolean))];
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY, scope_id TEXT NOT NULL, title TEXT NOT NULL,
        content TEXT NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS memories_scope_idx ON memories(scope_id, updated_at);
      CREATE TABLE IF NOT EXISTS packets (
        task_id TEXT NOT NULL, scope_id TEXT NOT NULL, version INTEGER NOT NULL,
        goal TEXT NOT NULL, locked_decisions TEXT NOT NULL, last_completed TEXT NOT NULL,
        open_steps TEXT NOT NULL, artifacts TEXT NOT NULL, verification TEXT NOT NULL,
        created_at TEXT NOT NULL, PRIMARY KEY(task_id, version)
      );
      CREATE INDEX IF NOT EXISTS packets_scope_task_idx ON packets(scope_id, task_id, version);
      CREATE TABLE IF NOT EXISTS leases (
        task_id TEXT NOT NULL, scope_id TEXT NOT NULL, owner_id TEXT NOT NULL,
        expires_at TEXT NOT NULL, PRIMARY KEY(task_id, scope_id)
      );
      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY, scope_id TEXT NOT NULL, action TEXT NOT NULL,
        resource_id TEXT NOT NULL, decision TEXT NOT NULL, created_at TEXT NOT NULL
      );
    `);
    for (const scope of this.scopes) {
      this.db.prepare("INSERT OR IGNORE INTO events VALUES (?, ?, ?, ?, ?, ?)").run(
        randomUUID(), scope, "scope_available", scope, "allow", new Date().toISOString()
      );
    }
  }

  listScopes() { return this.scopes.map(id => ({ id, label: id })); }
  hasScope(scope: string) { return this.scopes.includes(scope); }

  private event(scope: string, action: string, resource: string, decision = "allow") {
    this.db.prepare("INSERT INTO events VALUES (?, ?, ?, ?, ?, ?)").run(
      randomUUID(), scope, action, resource, decision, new Date().toISOString()
    );
  }

  save(scope: string, title: string, content: string, source: string) {
    this.assertScope(scope);
    const now = new Date().toISOString();
    const id = randomUUID();
    this.db.prepare("INSERT INTO memories VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, scope, title, content, source, now, now);
    this.event(scope, "memory_save", id);
    return { id, scope_id: scope, title, source, created_at: now };
  }

  recall(scope: string, query: string, limit = 10): MemoryRow[] {
    this.assertScope(scope);
    const rows = this.db.prepare(`
      SELECT * FROM memories WHERE scope_id = ?
      AND (title LIKE ? OR content LIKE ?)
      ORDER BY updated_at DESC LIMIT ?
    `).all(scope, `%${query}%`, `%${query}%`, Math.min(Math.max(limit, 1), 50)) as MemoryRow[];
    this.event(scope, "memory_recall", query || "*");
    return rows;
  }

  checkpoint(input: Omit<Packet, "version" | "created_at">, ownerId: string, expectedVersion: number) {
    this.assertScope(input.scope_id);
    const tx = this.db.transaction(() => {
      const now = new Date();
      const nowIso = now.toISOString();
      const lease = this.db.prepare("SELECT * FROM leases WHERE task_id = ? AND scope_id = ?").get(input.task_id, input.scope_id) as { owner_id: string; expires_at: string } | undefined;
      if (lease && new Date(lease.expires_at) > now && lease.owner_id !== ownerId) {
        throw new Error("Task is leased by another agent. Retry after the lease expires.");
      }
      const latest = this.db.prepare("SELECT MAX(version) AS version FROM packets WHERE task_id = ? AND scope_id = ?").get(input.task_id, input.scope_id) as { version: number | null };
      const current = latest.version ?? 0;
      if (current !== expectedVersion) throw new Error(`Version conflict: expected ${expectedVersion}, current version is ${current}.`);
      const next = current + 1;
      this.db.prepare("INSERT OR REPLACE INTO leases VALUES (?, ?, ?, ?)").run(
        input.task_id, input.scope_id, ownerId, new Date(now.getTime() + 60_000).toISOString()
      );
      this.db.prepare("INSERT INTO packets VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
        input.task_id, input.scope_id, next, input.goal, JSON.stringify(input.locked_decisions),
        input.last_completed, JSON.stringify(input.open_steps), JSON.stringify(input.artifacts),
        input.verification, nowIso
      );
      this.event(input.scope_id, "checkpoint", input.task_id);
      return { ...input, version: next, created_at: nowIso };
    });
    return tx();
  }

  resume(scope: string, taskId: string): Packet | null {
    this.assertScope(scope);
    const row = this.db.prepare(`
      SELECT * FROM packets WHERE scope_id = ? AND task_id = ?
      ORDER BY version DESC LIMIT 1
    `).get(scope, taskId) as (Omit<Packet, "locked_decisions" | "open_steps" | "artifacts"> & {
      locked_decisions: string; open_steps: string; artifacts: string;
    }) | undefined;
    this.event(scope, "resume", taskId, row ? "allow" : "not_found");
    if (!row) return null;
    return { ...row, locked_decisions: JSON.parse(row.locked_decisions), open_steps: JSON.parse(row.open_steps), artifacts: JSON.parse(row.artifacts) };
  }

  flagStatus(scope: string, taskId: string) {
    this.assertScope(scope);
    const events = this.db.prepare("SELECT action, decision, created_at FROM events WHERE scope_id = ? AND resource_id = ? ORDER BY created_at DESC LIMIT 20").all(scope, taskId);
    return { task_id: taskId, scope_id: scope, recent_events: events };
  }

  private assertScope(scope: string) {
    if (!this.hasScope(scope)) throw new Error("Access denied: scope is not available to this OpenVouch instance.");
  }

  close() { this.db.close(); }
}
