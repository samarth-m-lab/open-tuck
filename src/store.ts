import Database from "better-sqlite3";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { defaultPolicy, type JitTier } from "./policy.js";

export type MemoryRow = {
  id: string;
  scope_id: string;
  title: string;
  content: string;
  content_hash: string;
  source: string;
  status: "active" | "quarantined" | "purged";
  created_at: string;
  updated_at: string;
};

export type Packet = {
  task_id: string;
  scope_id: string;
  version: number;
  goal: string;
  locked_decisions: string[];
  last_completed: string;
  open_steps: string[];
  artifacts: string[];
  verification: string;
  created_at: string;
};

export type AuditEventRow = {
  seq: number;
  ts: string;
  scope_slug: string;
  destination: string;
  jit_tier: string;
  action: string;
  details: string;
  prev_hash: string;
  row_hash: string;
};

export type AuditVerification = {
  valid: boolean;
  count: number;
  brokenAtSeq?: number;
  reason?: string;
};

export class ConflictError extends Error {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export function resolveDefaultDbPath(): string {
  return join(homedir(), ".opentuck", "opentuck.db");
}

export function expandDbPath(rawPath?: string): string {
  if (!rawPath || !rawPath.trim()) return resolveDefaultDbPath();
  const trimmed = rawPath.trim();
  if (trimmed === "~") return homedir();
  if (trimmed.startsWith("~/")) return join(homedir(), trimmed.slice(2));
  return resolve(trimmed);
}

const GENESIS_HASH = "GENESIS";
const DEFAULT_LEASE_MS = 60_000;

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function canonicalAuditPayload(row: Omit<AuditEventRow, "row_hash">): string {
  return JSON.stringify([
    row.seq,
    row.ts,
    row.scope_slug,
    row.destination,
    row.jit_tier,
    row.action,
    row.details,
    row.prev_hash
  ]);
}

function computeRowHash(row: Omit<AuditEventRow, "row_hash">): string {
  return sha256(row.prev_hash + "\n" + canonicalAuditPayload(row));
}

function buildFtsQuery(input: string): string | null {
  const tokens = input
    .trim()
    .split(/\s+/)
    .map(token => token.replace(/[^A-Za-z0-9_]/g, ""))
    .filter(Boolean);
  if (!tokens.length) return null;
  return tokens.map(token => `"${token}"*`).join(" AND ");
}

export class Store {
  private db: Database.Database;
  private scopes: string[];

  constructor(path: string, scopes: string[]) {
    const absolute = expandDbPath(path);
    mkdirSync(dirname(absolute), { recursive: true });
    this.db = new Database(absolute);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.db.pragma("synchronous = FULL");
    this.scopes = [...new Set(scopes.map(s => s.trim()).filter(Boolean))];
    this.migrate();
    this.seedScopes();
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS scopes (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        policies_json TEXT NOT NULL,
        cloud_approved_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY,
        scope_id TEXT NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        content_clean TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        source_client TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('active','quarantined','purged')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS memories_scope_idx ON memories(scope_id, updated_at);

      CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(
        title,
        content_clean,
        scope_id UNINDEXED,
        memory_id UNINDEXED
      );

      CREATE TABLE IF NOT EXISTS handoff_packets (
        id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        scope_id TEXT NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
        version INTEGER NOT NULL,
        packet_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(scope_id, task_id, version)
      );
      CREATE INDEX IF NOT EXISTS handoff_packets_scope_task_idx
        ON handoff_packets(scope_id, task_id, version);

      CREATE TRIGGER IF NOT EXISTS handoff_packets_no_update
      BEFORE UPDATE ON handoff_packets
      BEGIN
        SELECT RAISE(ABORT, 'handoff_packets are immutable');
      END;

      CREATE TRIGGER IF NOT EXISTS handoff_packets_no_delete
      BEFORE DELETE ON handoff_packets
      BEGIN
        SELECT RAISE(ABORT, 'handoff_packets are immutable');
      END;

      CREATE TABLE IF NOT EXISTS task_leases (
        scope_id TEXT NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
        task_id TEXT NOT NULL,
        locked_version INTEGER NOT NULL,
        active_client TEXT NOT NULL,
        lease_expires_at TEXT NOT NULL,
        PRIMARY KEY (scope_id, task_id)
      );

      CREATE TABLE IF NOT EXISTS audit_events (
        seq INTEGER PRIMARY KEY,
        ts TEXT NOT NULL,
        scope_slug TEXT NOT NULL,
        destination TEXT NOT NULL,
        jit_tier TEXT NOT NULL,
        action TEXT NOT NULL,
        details TEXT NOT NULL,
        prev_hash TEXT NOT NULL,
        row_hash TEXT NOT NULL
      );

      CREATE TRIGGER IF NOT EXISTS audit_events_no_update
      BEFORE UPDATE ON audit_events
      BEGIN
        SELECT RAISE(ABORT, 'audit_events are append-only');
      END;

      CREATE TRIGGER IF NOT EXISTS audit_events_no_delete
      BEFORE DELETE ON audit_events
      BEGIN
        SELECT RAISE(ABORT, 'audit_events are append-only');
      END;
    `);
  }

  private seedScopes() {
    const insertScope = this.db.prepare(`
      INSERT OR IGNORE INTO scopes (id, slug, name, description, policies_json, cloud_approved_json, created_at)
      VALUES (?, ?, ?, NULL, ?, '{}', ?)
    `);
    const policiesJson = JSON.stringify({
      local: defaultPolicy("local"),
      cloud: defaultPolicy("cloud")
    });
    for (const scope of this.scopes) {
      const info = insertScope.run(scope, scope, scope, policiesJson, new Date().toISOString());
      if (info.changes > 0) {
        this.recordAuditEvent(scope, "local", "tier_1_ambient", "scope_available", { scope_id: scope, decision: "allow" });
      }
    }
  }

  listScopes() {
    return this.scopes.map(id => ({ id, label: id }));
  }

  hasScope(scope: string) {
    return this.scopes.includes(scope);
  }

  recordAuditEvent(
    scope: string,
    destination: string,
    jitTier: JitTier,
    action: string,
    details: Record<string, unknown> = {}
  ): AuditEventRow {
    const tx = this.db.transaction(() => {
      const prev = this.db
        .prepare("SELECT seq, row_hash FROM audit_events ORDER BY seq DESC LIMIT 1")
        .get() as { seq: number; row_hash: string } | undefined;
      const seq = (prev?.seq ?? 0) + 1;
      const prev_hash = prev?.row_hash ?? GENESIS_HASH;
      const base: Omit<AuditEventRow, "row_hash"> = {
        seq,
        ts: new Date().toISOString(),
        scope_slug: scope,
        destination,
        jit_tier: jitTier,
        action,
        details: JSON.stringify(details),
        prev_hash
      };
      const row_hash = computeRowHash(base);
      this.db
        .prepare(
          `INSERT INTO audit_events (seq, ts, scope_slug, destination, jit_tier, action, details, prev_hash, row_hash)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          base.seq,
          base.ts,
          base.scope_slug,
          base.destination,
          base.jit_tier,
          base.action,
          base.details,
          base.prev_hash,
          row_hash
        );
      return { ...base, row_hash };
    });
    return tx();
  }

  verifyAuditChain(): AuditVerification {
    const rows = this.db
      .prepare("SELECT seq, ts, scope_slug, destination, jit_tier, action, details, prev_hash, row_hash FROM audit_events ORDER BY seq ASC")
      .all() as AuditEventRow[];
    let expectedPrev = GENESIS_HASH;
    let expectedSeq = 1;
    for (const row of rows) {
      if (row.seq !== expectedSeq) {
        return {
          valid: false,
          count: rows.length,
          brokenAtSeq: row.seq,
          reason: `Sequence gap or reorder detected: expected ${expectedSeq}, found ${row.seq}.`
        };
      }
      if (row.prev_hash !== expectedPrev) {
        return {
          valid: false,
          count: rows.length,
          brokenAtSeq: row.seq,
          reason: `Broken prev_hash link at seq ${row.seq}.`
        };
      }
      const { row_hash, ...rest } = row;
      const recomputed = computeRowHash(rest);
      if (recomputed !== row_hash) {
        return {
          valid: false,
          count: rows.length,
          brokenAtSeq: row.seq,
          reason: `Hash mismatch detected at seq ${row.seq}.`
        };
      }
      expectedPrev = row_hash;
      expectedSeq += 1;
    }
    return { valid: true, count: rows.length };
  }

  save(scope: string, title: string, content: string, source: string) {
    this.assertScope(scope);
    const tx = this.db.transaction(() => {
      const now = new Date().toISOString();
      const id = randomUUID();
      const contentHash = sha256(content);
      this.db
        .prepare(
          `INSERT INTO memories (id, scope_id, title, content_clean, content_hash, source_client, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`
        )
        .run(id, scope, title, content, contentHash, source, now, now);
      this.db
        .prepare("INSERT INTO memories_fts (title, content_clean, scope_id, memory_id) VALUES (?, ?, ?, ?)")
        .run(title, content, scope, id);
      this.recordAuditEvent(scope, "local", "tier_1_ambient", "memory_save", {
        memory_id: id,
        source,
        content_hash: contentHash,
        decision: "allow"
      });
      return { id, scope_id: scope, title, source, content_hash: contentHash, created_at: now };
    });
    return tx();
  }

  recall(scope: string, query: string, limit = 10): MemoryRow[] {
    this.assertScope(scope);
    const bounded = Math.min(Math.max(limit, 1), 50);
    const ftsQuery = buildFtsQuery(query);
    let rows: Array<{
      id: string;
      scope_id: string;
      title: string;
      content_clean: string;
      content_hash: string;
      source_client: string;
      status: "active" | "quarantined" | "purged";
      created_at: string;
      updated_at: string;
    }>;

    if (ftsQuery) {
      rows = this.db
        .prepare(
          `SELECT m.id, m.scope_id, m.title, m.content_clean, m.content_hash, m.source_client, m.status, m.created_at, m.updated_at
           FROM memories_fts f
           JOIN memories m ON m.id = f.memory_id
           WHERE memories_fts MATCH ? AND f.scope_id = ? AND m.scope_id = ? AND m.status = 'active'
           ORDER BY bm25(memories_fts), m.updated_at DESC
           LIMIT ?`
        )
        .all(ftsQuery, scope, scope, bounded) as typeof rows;
    } else {
      rows = this.db
        .prepare(
          `SELECT id, scope_id, title, content_clean, content_hash, source_client, status, created_at, updated_at
           FROM memories
           WHERE scope_id = ? AND status = 'active'
           ORDER BY updated_at DESC
           LIMIT ?`
        )
        .all(scope, bounded) as typeof rows;
    }

    this.recordAuditEvent(scope, "local", "tier_1_ambient", "memory_recall", {
      query_present: Boolean(ftsQuery),
      result_count: rows.length,
      decision: "allow"
    });

    return rows.map(row => ({
      id: row.id,
      scope_id: row.scope_id,
      title: row.title,
      content: row.content_clean,
      content_hash: row.content_hash,
      source: row.source_client,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at
    }));
  }

  /**
   * Dashboard-only destructive deletion helper. Never expose this as an MCP tool.
   */
  purgeMemory(scope: string, memoryId: string): boolean {
    this.assertScope(scope);
    const tx = this.db.transaction(() => {
      const existing = this.db
        .prepare("SELECT id FROM memories WHERE id = ? AND scope_id = ?")
        .get(memoryId, scope) as { id: string } | undefined;
      if (!existing) return false;
      this.db.prepare("DELETE FROM memories_fts WHERE memory_id = ? AND scope_id = ?").run(memoryId, scope);
      this.db.prepare("DELETE FROM memories WHERE id = ? AND scope_id = ?").run(memoryId, scope);
      this.recordAuditEvent(scope, "local", "tier_3_focused_gate", "memory_purge", {
        memory_id: memoryId,
        decision: "purged_by_user"
      });
      return true;
    });
    return tx();
  }

  checkpoint(
    input: Omit<Packet, "version" | "created_at">,
    ownerId: string,
    expectedVersion: number,
    leaseDurationMs = DEFAULT_LEASE_MS
  ): Packet {
    this.assertScope(input.scope_id);
    const tx = this.db.transaction(() => {
      const now = new Date();
      const nowIso = now.toISOString();
      const lease = this.db
        .prepare("SELECT locked_version, active_client, lease_expires_at FROM task_leases WHERE scope_id = ? AND task_id = ?")
        .get(input.scope_id, input.task_id) as
        | { locked_version: number; active_client: string; lease_expires_at: string }
        | undefined;

      if (lease && new Date(lease.lease_expires_at) > now && lease.active_client !== ownerId) {
        this.recordAuditEvent(input.scope_id, "local", "tier_2_auto_handled", "checkpoint_conflict", {
          task_id: input.task_id,
          reason: "active_lease",
          decision: "conflict_409"
        });
        throw new ConflictError("Task is leased by another agent. Retry after the lease expires.");
      }

      const latest = this.db
        .prepare("SELECT MAX(version) AS version FROM handoff_packets WHERE scope_id = ? AND task_id = ?")
        .get(input.scope_id, input.task_id) as { version: number | null };
      const current = latest.version ?? 0;

      if (current !== expectedVersion) {
        this.recordAuditEvent(input.scope_id, "local", "tier_2_auto_handled", "checkpoint_conflict", {
          task_id: input.task_id,
          expected_version: expectedVersion,
          current_version: current,
          decision: "conflict_409"
        });
        throw new ConflictError(`Version conflict: expected ${expectedVersion}, current version is ${current}.`);
      }

      const next = current + 1;
      const packet: Packet = { ...input, version: next, created_at: nowIso };
      const expiresAt = new Date(now.getTime() + leaseDurationMs).toISOString();

      this.db
        .prepare(
          `INSERT INTO task_leases (scope_id, task_id, locked_version, active_client, lease_expires_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(scope_id, task_id) DO UPDATE SET
             locked_version = excluded.locked_version,
             active_client = excluded.active_client,
             lease_expires_at = excluded.lease_expires_at`
        )
        .run(input.scope_id, input.task_id, next, ownerId, expiresAt);

      this.db
        .prepare(
          `INSERT INTO handoff_packets (id, task_id, scope_id, version, packet_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(randomUUID(), input.task_id, input.scope_id, next, JSON.stringify(packet), nowIso);

      this.recordAuditEvent(input.scope_id, "local", "tier_1_ambient", "checkpoint", {
        task_id: input.task_id,
        version: next,
        active_client: ownerId,
        decision: "allow"
      });
      return packet;
    });
    return tx();
  }

  getLease(scope: string, taskId: string) {
    this.assertScope(scope);
    return this.db
      .prepare("SELECT scope_id, task_id, locked_version, active_client, lease_expires_at FROM task_leases WHERE scope_id = ? AND task_id = ?")
      .get(scope, taskId) as
      | { scope_id: string; task_id: string; locked_version: number; active_client: string; lease_expires_at: string }
      | undefined;
  }

  resume(scope: string, taskId: string): Packet | null {
    this.assertScope(scope);
    const row = this.db
      .prepare(
        `SELECT packet_json FROM handoff_packets
         WHERE scope_id = ? AND task_id = ?
         ORDER BY version DESC LIMIT 1`
      )
      .get(scope, taskId) as { packet_json: string } | undefined;

    this.recordAuditEvent(scope, "local", "tier_1_ambient", "resume", {
      task_id: taskId,
      decision: row ? "allow" : "not_found"
    });
    if (!row) return null;
    return JSON.parse(row.packet_json) as Packet;
  }

  flagStatus(scope: string, taskId: string) {
    this.assertScope(scope);
    const allScopeEvents = this.db
      .prepare(
        `SELECT seq, ts, action, jit_tier, details
         FROM audit_events
         WHERE scope_slug = ?
         ORDER BY seq DESC
         LIMIT 100`
      )
      .all(scope) as Array<{ seq: number; ts: string; action: string; jit_tier: string; details: string }>;

    const recent_events = allScopeEvents
      .filter(row => {
        try {
          const parsed = JSON.parse(row.details) as { task_id?: string };
          return parsed.task_id === taskId;
        } catch {
          return false;
        }
      })
      .slice(0, 20)
      .map(row => ({
        seq: row.seq,
        action: row.action,
        jit_tier: row.jit_tier,
        details: JSON.parse(row.details) as Record<string, unknown>,
        created_at: row.ts
      }));

    const chain = this.verifyAuditChain();
    return {
      task_id: taskId,
      scope_id: scope,
      audit_chain_valid: chain.valid,
      recent_events
    };
  }

  exportEvidence(scope: string) {
    this.assertScope(scope);
    const events = this.db
      .prepare(
        `SELECT seq, ts, scope_slug, destination, jit_tier, action, details, prev_hash, row_hash
         FROM audit_events
         WHERE scope_slug = ?
         ORDER BY seq ASC`
      )
      .all(scope) as AuditEventRow[];
    const chain = this.verifyAuditChain();
    return {
      scope_id: scope,
      total_events: events.length,
      chain_valid: chain.valid,
      chain_checked_total: chain.count,
      events
    };
  }

  private assertScope(scope: string) {
    if (!this.hasScope(scope)) {
      throw new Error("Access denied: scope is not available to this Open Tuck instance.");
    }
  }

  close() {
    this.db.close();
  }
}
