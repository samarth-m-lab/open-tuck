import Database from "better-sqlite3";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  defaultPolicy,
  enforcePolicyInvariants,
  type DataCategory,
  type DestinationType,
  type JitTier,
  type PolicyAction,
  type PolicyMatrix
} from "./policy.js";
import type {
  CollabEntryRow,
  CollabKind,
  CollabRelayMode,
  CollabRole,
  CollabStatus
} from "./collab.js";

export type ScopeRow = {
  id: string;
  label: string;
  name: string;
  description: string | null;
  instructions: string;
  created_at: string;
  memory_count: number;
  task_count: number;
  event_count: number;
};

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

export type ProjectFileRow = {
  id: string;
  scope_id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  content: string;
  content_hash: string;
  status: "active" | "quarantined";
  created_at: string;
};

export type TaskSummary = {
  task_id: string;
  scope_id: string;
  latest_version: number;
  goal: string;
  last_completed: string;
  open_steps: string[];
  artifacts: string[];
  locked_decisions: string[];
  verification: string;
  updated_at: string;
  lease: {
    active_client: string;
    locked_version: number;
    lease_expires_at: string;
    active: boolean;
  } | null;
};

export type RememberedRule = {
  destination_id: string;
  destination_type: DestinationType;
  category: DataCategory;
  action: PolicyAction;
  created_at: string;
};

export type ScopePolicies = {
  local: PolicyMatrix;
  cloud: PolicyMatrix;
  cloud_approved: Record<string, string>;
  remembered: RememberedRule[];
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
  packet_hash?: string;
};

export type ChatMessageRow = {
  id: string;
  scope_id: string;
  role: "user" | "assistant" | "system";
  destination_id: string;
  jit_tier: string;
  content: string;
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

export type StoreOptions = {
  /** When true, existing scopes persisted in SQLite are also loaded and allowed. */
  loadPersistedScopes?: boolean;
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

export function resolveLegacyDbPath(): string {
  return join(homedir(), ".openvouch", "vouch.db");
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

  constructor(path: string, scopes: string[], options: StoreOptions = {}) {
    const absolute = expandDbPath(path);
    mkdirSync(dirname(absolute), { recursive: true });
    try {
      this.db = new Database(absolute);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/Could not locate the bindings file|better_sqlite3\.node|NODE_MODULE_VERSION/i.test(msg)) {
        throw new Error(
          "Open Tuck's local SQLite addon (better-sqlite3) is not built for this Node.js version. " +
            "On npm 12+, install scripts are blocked by default. " +
            "Fix: run `npm rebuild better-sqlite3` (or add \"allowScripts\": { \"better-sqlite3\": true } to package.json and reinstall)."
        );
      }
      throw new Error(`Could not open Open Tuck SQLite database at ${absolute}: ${msg}`);
    }
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.db.pragma("synchronous = FULL");
    this.scopes = [...new Set(scopes.map(s => s.trim()).filter(Boolean))];
    this.migrate();
    this.seedScopes();
    if (options.loadPersistedScopes) {
      const persisted = this.db
        .prepare("SELECT id FROM scopes ORDER BY created_at ASC")
        .all() as Array<{ id: string }>;
      for (const row of persisted) {
        if (!this.scopes.includes(row.id)) {
          this.scopes.push(row.id);
        }
      }
    }
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS scopes (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        instructions TEXT NOT NULL DEFAULT '',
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

      CREATE TABLE IF NOT EXISTS project_files (
        id TEXT PRIMARY KEY,
        scope_id TEXT NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        content_clean TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('active','quarantined')),
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS project_files_scope_idx ON project_files(scope_id, created_at);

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

      CREATE TABLE IF NOT EXISTS provider_configs (
        provider_id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        base_url TEXT NOT NULL,
        model TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 0,
        api_key_enc TEXT,
        key_hint TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        scope_id TEXT NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
        destination_id TEXT NOT NULL,
        jit_tier TEXT NOT NULL,
        content_clean TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS messages_scope_idx ON messages(scope_id, created_at);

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

      CREATE TABLE IF NOT EXISTS collab_entries (
        id TEXT PRIMARY KEY,
        scope_id TEXT NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
        task_id TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('task_spec','agent_response','disagreement','founder_decision','execution_evidence')),
        role TEXT NOT NULL CHECK (role IN ('antigravity','chatgpt','gemini','founder')),
        agent_name TEXT NOT NULL,
        relay_mode TEXT NOT NULL CHECK (relay_mode IN ('manual_relay','local_ui','builder_session','mcp_tool')),
        status TEXT NOT NULL CHECK (status IN ('active','quarantined','proposed','approved','rejected','deferred','open','resolved_by_founder')),
        ref_id TEXT,
        payload_json TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS collab_entries_scope_task_idx
        ON collab_entries(scope_id, task_id, created_at);

      CREATE TRIGGER IF NOT EXISTS collab_entries_no_update
      BEFORE UPDATE ON collab_entries
      BEGIN
        SELECT RAISE(ABORT, 'collab_entries are append-only');
      END;

      CREATE TRIGGER IF NOT EXISTS collab_entries_no_delete
      BEFORE DELETE ON collab_entries
      BEGIN
        SELECT RAISE(ABORT, 'collab_entries are append-only');
      END;

      CREATE TABLE IF NOT EXISTS app_state (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    // Safe additive migration for existing v0.1 databases missing scopes.instructions
    const cols = this.db.prepare("PRAGMA table_info(scopes)").all() as Array<{ name: string }>;
    if (!cols.some(c => c.name === "instructions")) {
      this.db.exec("ALTER TABLE scopes ADD COLUMN instructions TEXT NOT NULL DEFAULT ''");
    }
  }

  private seedScopes() {
    const insertScope = this.db.prepare(`
      INSERT OR IGNORE INTO scopes (id, slug, name, description, instructions, policies_json, cloud_approved_json, created_at)
      VALUES (?, ?, ?, NULL, '', ?, '{}', ?)
    `);
    const policiesJson = JSON.stringify({
      local: defaultPolicy("local"),
      cloud: defaultPolicy("cloud"),
      remembered: []
    });
    for (const scope of this.scopes) {
      const info = insertScope.run(scope, scope, scope, policiesJson, new Date().toISOString());
      if (info.changes > 0) {
        this.recordAuditEvent(scope, "local", "tier_1_ambient", "scope_available", { scope_id: scope, decision: "allow" });
      }
    }
  }

  listScopes(): ScopeRow[] {
    if (!this.scopes.length) return [];
    const placeholders = this.scopes.map(() => "?").join(",");
    const rows = this.db
      .prepare(
        `SELECT s.id, s.name, s.description, s.instructions, s.created_at,
                (SELECT COUNT(*) FROM memories m WHERE m.scope_id = s.id AND m.status = 'active') AS memory_count,
                (SELECT COUNT(DISTINCT h.task_id) FROM handoff_packets h WHERE h.scope_id = s.id) AS task_count,
                (SELECT COUNT(*) FROM audit_events a WHERE a.scope_slug = s.id) AS event_count
         FROM scopes s
         WHERE s.id IN (${placeholders})
         ORDER BY s.created_at ASC`
      )
      .all(...this.scopes) as Array<{
      id: string;
      name: string;
      description: string | null;
      instructions: string;
      created_at: string;
      memory_count: number;
      task_count: number;
      event_count: number;
    }>;
    return rows.map(r => ({
      id: r.id,
      label: r.name || r.id,
      name: r.name || r.id,
      description: r.description,
      instructions: r.instructions ?? "",
      created_at: r.created_at,
      memory_count: Number(r.memory_count ?? 0),
      task_count: Number(r.task_count ?? 0),
      event_count: Number(r.event_count ?? 0)
    }));
  }

  createScope(input: { id: string; name?: string; description?: string; instructions?: string }): ScopeRow {
    const slug = input.id.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug)) {
      throw new Error("Project ID must be 1-64 lowercase letters, numbers, or hyphens.");
    }
    const existing = this.db.prepare("SELECT id FROM scopes WHERE id = ?").get(slug) as { id: string } | undefined;
    if (existing) {
      throw new ConflictError(`Project "${slug}" already exists.`);
    }
    const name = (input.name ?? slug).trim().slice(0, 100) || slug;
    const description = input.description?.trim().slice(0, 500) || null;
    const instructions = input.instructions?.trim().slice(0, 10_000) ?? "";
    const now = new Date().toISOString();
    const policiesJson = JSON.stringify({
      local: defaultPolicy("local"),
      cloud: defaultPolicy("cloud"),
      remembered: []
    });
    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO scopes (id, slug, name, description, instructions, policies_json, cloud_approved_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, '{}', ?)`
        )
        .run(slug, slug, name, description, instructions, policiesJson, now);
      if (!this.scopes.includes(slug)) this.scopes.push(slug);
      this.recordAuditEvent(slug, "local", "tier_1_ambient", "scope_created", {
        scope_id: slug,
        name,
        decision: "allow"
      });
    });
    tx();
    return {
      id: slug,
      label: name,
      name,
      description,
      instructions,
      created_at: now,
      memory_count: 0,
      task_count: 0,
      event_count: 1
    };
  }

  updateScope(scope: string, input: { name?: string; description?: string; instructions?: string }): ScopeRow {
    this.assertScope(scope);
    const current = this.db
      .prepare("SELECT name, description, instructions FROM scopes WHERE id = ?")
      .get(scope) as { name: string; description: string | null; instructions: string };
    const name = input.name !== undefined ? input.name.trim().slice(0, 100) || current.name : current.name;
    const description =
      input.description !== undefined ? input.description.trim().slice(0, 500) || null : current.description;
    const instructions =
      input.instructions !== undefined ? input.instructions.trim().slice(0, 10_000) : current.instructions;
    this.db
      .prepare("UPDATE scopes SET name = ?, description = ?, instructions = ? WHERE id = ?")
      .run(name, description, instructions, scope);
    this.recordAuditEvent(scope, "local", "tier_1_ambient", "scope_updated", {
      scope_id: scope,
      decision: "allow"
    });
    return this.listScopes().find(s => s.id === scope)!;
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

  listMemories(
    scope: string,
    opts: { status?: "active" | "quarantined" | "all"; query?: string; limit?: number } = {}
  ): MemoryRow[] {
    this.assertScope(scope);
    const status = opts.status ?? "active";
    const bounded = Math.min(Math.max(opts.limit ?? 50, 1), 200);
    const ftsQuery = opts.query ? buildFtsQuery(opts.query) : null;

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

    if (ftsQuery && status === "active") {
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
    } else if (status === "all") {
      rows = this.db
        .prepare(
          `SELECT id, scope_id, title, content_clean, content_hash, source_client, status, created_at, updated_at
           FROM memories
           WHERE scope_id = ? AND status IN ('active', 'quarantined')
           ORDER BY updated_at DESC
           LIMIT ?`
        )
        .all(scope, bounded) as typeof rows;
    } else {
      rows = this.db
        .prepare(
          `SELECT id, scope_id, title, content_clean, content_hash, source_client, status, created_at, updated_at
           FROM memories
           WHERE scope_id = ? AND status = ?
           ORDER BY updated_at DESC
           LIMIT ?`
        )
        .all(scope, status, bounded) as typeof rows;
    }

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

  saveQuarantined(scope: string, title: string, content: string, source: string, reason: string) {
    this.assertScope(scope);
    const tx = this.db.transaction(() => {
      const now = new Date().toISOString();
      const id = randomUUID();
      const contentHash = sha256(content);
      this.db
        .prepare(
          `INSERT INTO memories (id, scope_id, title, content_clean, content_hash, source_client, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'quarantined', ?, ?)`
        )
        .run(id, scope, title, content, contentHash, source, now, now);
      this.recordAuditEvent(scope, source, "tier_3_focused_gate", "memory_quarantined", {
        memory_id: id,
        source,
        content_hash: contentHash,
        reason,
        decision: "quarantined"
      });
      return { id, scope_id: scope, title, source, content_hash: contentHash, status: "quarantined" as const, created_at: now };
    });
    return tx();
  }

  updateMemory(scope: string, memoryId: string, input: { title: string; content: string }): MemoryRow | null {
    this.assertScope(scope);
    const tx = this.db.transaction(() => {
      const existing = this.db
        .prepare(
          "SELECT id, scope_id, title, content_clean, source_client, status, created_at FROM memories WHERE id = ? AND scope_id = ?"
        )
        .get(memoryId, scope) as
        | { id: string; scope_id: string; title: string; content_clean: string; source_client: string; status: "active" | "quarantined" | "purged"; created_at: string }
        | undefined;
      if (!existing) return null;
      const now = new Date().toISOString();
      const contentHash = sha256(input.content);
      this.db
        .prepare("UPDATE memories SET title = ?, content_clean = ?, content_hash = ?, updated_at = ? WHERE id = ? AND scope_id = ?")
        .run(input.title, input.content, contentHash, now, memoryId, scope);
      this.db.prepare("DELETE FROM memories_fts WHERE memory_id = ? AND scope_id = ?").run(memoryId, scope);
      if (existing.status === "active") {
        this.db
          .prepare("INSERT INTO memories_fts (title, content_clean, scope_id, memory_id) VALUES (?, ?, ?, ?)")
          .run(input.title, input.content, scope, memoryId);
      }
      this.recordAuditEvent(scope, "ui", "tier_2_auto_handled", "memory_update", {
        memory_id: memoryId,
        content_hash: contentHash,
        decision: "allow"
      });
      return {
        id: existing.id,
        scope_id: existing.scope_id,
        title: input.title,
        content: input.content,
        content_hash: contentHash,
        source: existing.source_client,
        status: existing.status,
        created_at: existing.created_at,
        updated_at: now
      };
    });
    return tx();
  }

  setMemoryStatus(scope: string, memoryId: string, status: "active" | "quarantined"): boolean {
    this.assertScope(scope);
    const tx = this.db.transaction(() => {
      const existing = this.db
        .prepare("SELECT id, title, content_clean FROM memories WHERE id = ? AND scope_id = ?")
        .get(memoryId, scope) as { id: string; title: string; content_clean: string } | undefined;
      if (!existing) return false;
      const now = new Date().toISOString();
      this.db
        .prepare("UPDATE memories SET status = ?, updated_at = ? WHERE id = ? AND scope_id = ?")
        .run(status, now, memoryId, scope);
      this.db.prepare("DELETE FROM memories_fts WHERE memory_id = ? AND scope_id = ?").run(memoryId, scope);
      if (status === "active") {
        this.db
          .prepare("INSERT INTO memories_fts (title, content_clean, scope_id, memory_id) VALUES (?, ?, ?, ?)")
          .run(existing.title, existing.content_clean, scope, memoryId);
      }
      this.recordAuditEvent(scope, "ui", "tier_3_focused_gate", "memory_status_changed", {
        memory_id: memoryId,
        status,
        decision: status === "active" ? "approved" : "quarantined"
      });
      return true;
    });
    return tx();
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

  saveProjectFile(
    scope: string,
    input: { name: string; mime_type?: string; content: string; status?: "active" | "quarantined" }
  ): ProjectFileRow {
    this.assertScope(scope);
    const now = new Date().toISOString();
    const id = randomUUID();
    const name = input.name.trim().slice(0, 200) || "attachment.txt";
    const mime = input.mime_type?.trim().slice(0, 120) || "text/plain";
    const sizeBytes = Buffer.byteLength(input.content, "utf8");
    const contentHash = sha256(input.content);
    const status = input.status ?? "active";
    this.db
      .prepare(
        `INSERT INTO project_files (id, scope_id, name, mime_type, size_bytes, content_clean, content_hash, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, scope, name, mime, sizeBytes, input.content, contentHash, status, now);
    this.recordAuditEvent(scope, "ui", status === "quarantined" ? "tier_3_focused_gate" : "tier_1_ambient", "file_saved", {
      file_id: id,
      name,
      size_bytes: sizeBytes,
      content_hash: contentHash,
      decision: status === "quarantined" ? "quarantined" : "allow"
    });
    return {
      id,
      scope_id: scope,
      name,
      mime_type: mime,
      size_bytes: sizeBytes,
      content: input.content,
      content_hash: contentHash,
      status,
      created_at: now
    };
  }

  listProjectFiles(scope: string): ProjectFileRow[] {
    this.assertScope(scope);
    const rows = this.db
      .prepare(
        `SELECT id, scope_id, name, mime_type, size_bytes, content_clean, content_hash, status, created_at
         FROM project_files
         WHERE scope_id = ?
         ORDER BY created_at DESC`
      )
      .all(scope) as Array<{
      id: string;
      scope_id: string;
      name: string;
      mime_type: string;
      size_bytes: number;
      content_clean: string;
      content_hash: string;
      status: "active" | "quarantined";
      created_at: string;
    }>;
    return rows.map(r => ({
      id: r.id,
      scope_id: r.scope_id,
      name: r.name,
      mime_type: r.mime_type,
      size_bytes: r.size_bytes,
      content: r.content_clean,
      content_hash: r.content_hash,
      status: r.status,
      created_at: r.created_at
    }));
  }

  purgeProjectFile(scope: string, fileId: string): boolean {
    this.assertScope(scope);
    const info = this.db.prepare("DELETE FROM project_files WHERE id = ? AND scope_id = ?").run(fileId, scope);
    if (info.changes > 0) {
      this.recordAuditEvent(scope, "ui", "tier_3_focused_gate", "file_purge", {
        file_id: fileId,
        decision: "purged_by_user"
      });
      return true;
    }
    return false;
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
      const packetBase: Omit<Packet, "packet_hash"> = { ...input, version: next, created_at: nowIso };
      const packetHash = sha256(JSON.stringify(packetBase));
      const packet: Packet = { ...packetBase, packet_hash: packetHash };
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
        packet_hash: packetHash,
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

  releaseLease(scope: string, taskId: string): boolean {
    this.assertScope(scope);
    const info = this.db.prepare("DELETE FROM task_leases WHERE scope_id = ? AND task_id = ?").run(scope, taskId);
    if (info.changes > 0) {
      this.recordAuditEvent(scope, "ui", "tier_1_ambient", "lease_released", {
        task_id: taskId,
        decision: "allow"
      });
      return true;
    }
    return false;
  }

  listTasks(scope: string): TaskSummary[] {
    this.assertScope(scope);
    const rows = this.db
      .prepare(
        `SELECT h.task_id, h.packet_json, h.version, h.created_at
         FROM handoff_packets h
         INNER JOIN (
           SELECT task_id, MAX(version) AS max_version
           FROM handoff_packets
           WHERE scope_id = ?
           GROUP BY task_id
         ) latest ON h.task_id = latest.task_id AND h.version = latest.max_version
         WHERE h.scope_id = ?
         ORDER BY h.created_at DESC`
      )
      .all(scope, scope) as Array<{ task_id: string; packet_json: string; version: number; created_at: string }>;

    const now = Date.now();
    return rows.map(row => {
      const packet = JSON.parse(row.packet_json) as Packet;
      const lease = this.getLease(scope, row.task_id);
      return {
        task_id: row.task_id,
        scope_id: scope,
        latest_version: row.version,
        goal: packet.goal,
        last_completed: packet.last_completed,
        open_steps: packet.open_steps,
        artifacts: packet.artifacts,
        locked_decisions: packet.locked_decisions,
        verification: packet.verification,
        updated_at: row.created_at,
        lease: lease
          ? {
              active_client: lease.active_client,
              locked_version: lease.locked_version,
              lease_expires_at: lease.lease_expires_at,
              active: new Date(lease.lease_expires_at).getTime() > now
            }
          : null
      };
    });
  }

  listPacketVersions(scope: string, taskId: string): Packet[] {
    this.assertScope(scope);
    const rows = this.db
      .prepare(
        `SELECT packet_json FROM handoff_packets
         WHERE scope_id = ? AND task_id = ?
         ORDER BY version DESC`
      )
      .all(scope, taskId) as Array<{ packet_json: string }>;
    return rows.map(r => {
      const parsed = JSON.parse(r.packet_json) as Packet;
      if (parsed.packet_hash) return parsed;
      return { ...parsed, packet_hash: sha256(JSON.stringify(parsed)) };
    });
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
    const parsed = JSON.parse(row.packet_json) as Packet;
    if (parsed.packet_hash) return parsed;
    return { ...parsed, packet_hash: sha256(JSON.stringify(parsed)) };
  }

  getPolicies(scope: string): ScopePolicies {
    this.assertScope(scope);
    const row = this.db
      .prepare("SELECT policies_json, cloud_approved_json FROM scopes WHERE id = ?")
      .get(scope) as { policies_json: string; cloud_approved_json: string };
    const parsed = JSON.parse(row.policies_json || "{}") as {
      local?: PolicyMatrix;
      cloud?: PolicyMatrix;
      remembered?: RememberedRule[];
    };
    const cloudApproved = JSON.parse(row.cloud_approved_json || "{}") as Record<string, string>;
    return {
      local: enforcePolicyInvariants("local", parsed.local ?? {}),
      cloud: enforcePolicyInvariants("cloud", parsed.cloud ?? {}),
      cloud_approved: cloudApproved,
      remembered: Array.isArray(parsed.remembered) ? parsed.remembered : []
    };
  }

  setPolicyRule(scope: string, destinationType: DestinationType, category: DataCategory, action: PolicyAction): ScopePolicies {
    this.assertScope(scope);
    if (destinationType === "cloud" && category === "api_keys_secrets" && action !== "BLOCK") {
      throw new Error("Hard invariant: API keys & secrets sent to cloud destinations must remain BLOCK.");
    }
    const current = this.getPolicies(scope);
    const updated = {
      ...current,
      [destinationType]: enforcePolicyInvariants(destinationType, {
        ...current[destinationType],
        [category]: action
      })
    };
    this.db
      .prepare("UPDATE scopes SET policies_json = ? WHERE id = ?")
      .run(
        JSON.stringify({ local: updated.local, cloud: updated.cloud, remembered: updated.remembered }),
        scope
      );
    this.recordAuditEvent(scope, destinationType, "tier_3_focused_gate", "policy_updated", {
      destination_type: destinationType,
      category,
      action,
      decision: "allow"
    });
    return updated;
  }

  rememberChoice(
    scope: string,
    destinationId: string,
    destinationType: DestinationType,
    category: DataCategory,
    action: PolicyAction
  ): ScopePolicies {
    this.assertScope(scope);
    if (destinationType === "cloud" && category === "api_keys_secrets") {
      throw new Error("Hard invariant: API keys & secrets cannot be exempted by a remembered rule.");
    }
    const current = this.getPolicies(scope);
    const filtered = current.remembered.filter(
      r => !(r.destination_id === destinationId && r.category === category)
    );
    const nextRule: RememberedRule = {
      destination_id: destinationId,
      destination_type: destinationType,
      category,
      action,
      created_at: new Date().toISOString()
    };
    const remembered = [...filtered, nextRule];
    this.db
      .prepare("UPDATE scopes SET policies_json = ? WHERE id = ?")
      .run(JSON.stringify({ local: current.local, cloud: current.cloud, remembered }), scope);
    this.recordAuditEvent(scope, destinationId, "tier_3_focused_gate", "policy_remembered", {
      destination_id: destinationId,
      category,
      action,
      decision: "allow"
    });
    return { ...current, remembered };
  }

  revokeRememberedChoice(scope: string, destinationId: string, category: DataCategory): ScopePolicies {
    this.assertScope(scope);
    const current = this.getPolicies(scope);
    const remembered = current.remembered.filter(
      r => !(r.destination_id === destinationId && r.category === category)
    );
    this.db
      .prepare("UPDATE scopes SET policies_json = ? WHERE id = ?")
      .run(JSON.stringify({ local: current.local, cloud: current.cloud, remembered }), scope);
    this.recordAuditEvent(scope, destinationId, "tier_2_auto_handled", "policy_revoked", {
      destination_id: destinationId,
      category,
      decision: "allow"
    });
    return { ...current, remembered };
  }

  isFirstCloudUse(scope: string, destinationId: string): boolean {
    const policies = this.getPolicies(scope);
    return !policies.cloud_approved[destinationId];
  }

  approveCloudDestination(scope: string, destinationId: string): void {
    this.assertScope(scope);
    const policies = this.getPolicies(scope);
    const cloudApproved = { ...policies.cloud_approved, [destinationId]: new Date().toISOString() };
    this.db
      .prepare("UPDATE scopes SET cloud_approved_json = ? WHERE id = ?")
      .run(JSON.stringify(cloudApproved), scope);
    this.recordAuditEvent(scope, destinationId, "tier_3_focused_gate", "cloud_destination_approved", {
      destination_id: destinationId,
      decision: "approved"
    });
  }

  saveProviderConfig(row: {
    provider_id: string;
    label: string;
    base_url: string;
    model: string;
    enabled: boolean;
    api_key_enc?: string | null;
    key_hint?: string | null;
  }): void {
    const now = new Date().toISOString();
    const existing = this.db
      .prepare("SELECT api_key_enc, key_hint FROM provider_configs WHERE provider_id = ?")
      .get(row.provider_id) as { api_key_enc: string | null; key_hint: string | null } | undefined;
    const apiKeyEnc = row.api_key_enc !== undefined ? row.api_key_enc : existing?.api_key_enc ?? null;
    const keyHint = row.key_hint !== undefined ? row.key_hint : existing?.key_hint ?? null;
    this.db
      .prepare(
        `INSERT INTO provider_configs (provider_id, label, base_url, model, enabled, api_key_enc, key_hint, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(provider_id) DO UPDATE SET
           label = excluded.label,
           base_url = excluded.base_url,
           model = excluded.model,
           enabled = excluded.enabled,
           api_key_enc = excluded.api_key_enc,
           key_hint = excluded.key_hint,
           updated_at = excluded.updated_at`
      )
      .run(row.provider_id, row.label, row.base_url, row.model, row.enabled ? 1 : 0, apiKeyEnc, keyHint, now);
  }

  getProviderConfigs() {
    return this.db
      .prepare(
        "SELECT provider_id, label, base_url, model, enabled, api_key_enc, key_hint, updated_at FROM provider_configs"
      )
      .all() as Array<{
      provider_id: string;
      label: string;
      base_url: string;
      model: string;
      enabled: number;
      api_key_enc: string | null;
      key_hint: string | null;
      updated_at: string;
    }>;
  }

  deleteProviderKey(providerId: string): void {
    this.db
      .prepare("UPDATE provider_configs SET api_key_enc = NULL, key_hint = NULL, updated_at = ? WHERE provider_id = ?")
      .run(new Date().toISOString(), providerId);
  }

  flagStatus(scope: string, taskId: string) {
    this.assertScope(scope);
    const rows = this.db
      .prepare(
        `SELECT seq, ts, action, jit_tier, details
         FROM audit_events
         WHERE scope_slug = ? AND json_extract(details, '$.task_id') = ?
         ORDER BY seq DESC
         LIMIT 20`
      )
      .all(scope, taskId) as Array<{ seq: number; ts: string; action: string; jit_tier: string; details: string }>;

    const recent_events = rows.map(row => ({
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

  appendMessage(
    scope: string,
    role: ChatMessageRow["role"],
    destinationId: string,
    jitTier: string,
    content: string
  ): ChatMessageRow {
    this.assertScope(scope);
    const id = randomUUID();
    const created_at = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO messages (id, scope_id, role, destination_id, jit_tier, content_clean, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, scope, role, destinationId, jitTier, content, created_at);
    return { id, scope_id: scope, role, destination_id: destinationId, jit_tier: jitTier, content, created_at };
  }

  listMessages(scope: string, limit = 100): ChatMessageRow[] {
    this.assertScope(scope);
    const bounded = Math.min(Math.max(limit, 1), 200);
    const rows = this.db
      .prepare(
        `SELECT id, scope_id, role, destination_id, jit_tier, content_clean, created_at
         FROM messages
         WHERE scope_id = ?
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .all(scope, bounded) as Array<{
      id: string;
      scope_id: string;
      role: ChatMessageRow["role"];
      destination_id: string;
      jit_tier: string;
      content_clean: string;
      created_at: string;
    }>;
    return rows
      .reverse()
      .map(r => ({
        id: r.id,
        scope_id: r.scope_id,
        role: r.role,
        destination_id: r.destination_id,
        jit_tier: r.jit_tier,
        content: r.content_clean,
        created_at: r.created_at
      }));
  }

  clearMessages(scope: string): number {
    this.assertScope(scope);
    const info = this.db.prepare("DELETE FROM messages WHERE scope_id = ?").run(scope);
    this.recordAuditEvent(scope, "ui", "tier_3_focused_gate", "messages_cleared", {
      cleared_count: info.changes,
      decision: "purged_by_user"
    });
    return info.changes;
  }

  /**
   * Dashboard-only destructive project purge. Never expose as an MCP tool.
   * Refuses to remove the last remaining project scope.
   */
  purgeScope(scope: string): boolean {
    this.assertScope(scope);
    if (this.scopes.length <= 1) {
      throw new Error("Cannot delete the last remaining project scope.");
    }
    const tx = this.db.transaction(() => {
      this.db.prepare("DELETE FROM memories_fts WHERE scope_id = ?").run(scope);
      const info = this.db.prepare("DELETE FROM scopes WHERE id = ?").run(scope);
      if (info.changes > 0) {
        this.scopes = this.scopes.filter(s => s !== scope);
        this.recordAuditEvent(scope, "ui", "tier_3_focused_gate", "scope_purged", {
          scope_id: scope,
          decision: "purged_by_user"
        });
        return true;
      }
      return false;
    });
    return tx();
  }

  exportEvidence(scope: string, opts: { from?: string; to?: string; action?: string } = {}) {
    this.assertScope(scope);
    const clauses: string[] = ["scope_slug = ?"];
    const params: unknown[] = [scope];
    if (opts.from) {
      clauses.push("ts >= ?");
      params.push(opts.from);
    }
    if (opts.to) {
      clauses.push("ts <= ?");
      params.push(opts.to);
    }
    if (opts.action) {
      clauses.push("action = ?");
      params.push(opts.action);
    }
    const events = this.db
      .prepare(
        `SELECT seq, ts, scope_slug, destination, jit_tier, action, details, prev_hash, row_hash
         FROM audit_events
         WHERE ${clauses.join(" AND ")}
         ORDER BY seq ASC`
      )
      .all(...params) as AuditEventRow[];

    const counts_by_action: Record<string, number> = {};
    const counts_by_decision: Record<string, number> = {};
    for (const ev of events) {
      counts_by_action[ev.action] = (counts_by_action[ev.action] ?? 0) + 1;
      try {
        const parsed = JSON.parse(ev.details) as { decision?: string };
        const dec = parsed.decision ?? "unknown";
        counts_by_decision[dec] = (counts_by_decision[dec] ?? 0) + 1;
      } catch {
        counts_by_decision.unknown = (counts_by_decision.unknown ?? 0) + 1;
      }
    }

    const actionTotal = Object.values(counts_by_action).reduce((a, b) => a + b, 0);
    const decisionTotal = Object.values(counts_by_decision).reduce((a, b) => a + b, 0);
    const chain = this.verifyAuditChain();
    return {
      scope_id: scope,
      window: { from: opts.from ?? null, to: opts.to ?? null, action: opts.action ?? null },
      total_events: events.length,
      counts_by_action,
      counts_by_decision,
      counts_reconciled: actionTotal === events.length && decisionTotal === events.length,
      chain_valid: chain.valid,
      chain_checked_total: chain.count,
      boundary_note:
        "Records only operations routed through Open Tuck and connected MCP tools. Direct activity outside Open Tuck is not covered.",
      events
    };
  }

  getOnboardingState(): {
    completed: boolean;
    dismissed: boolean;
    mode: "sandbox" | "local" | "cloud" | null;
    step: "welcome" | "mode" | "project" | "task" | "done";
    created_scope_id: string | null;
    checklist: {
      saved_memory: boolean;
      recalled_memory: boolean;
      checkpointed: boolean;
      resumed: boolean;
      viewed_ledger: boolean;
      viewed_report: boolean;
    };
  } {
    const fallback = {
      completed: false,
      dismissed: false,
      mode: null as "sandbox" | "local" | "cloud" | null,
      step: "welcome" as "welcome" | "mode" | "project" | "task" | "done",
      created_scope_id: null as string | null,
      checklist: {
        saved_memory: false,
        recalled_memory: false,
        checkpointed: false,
        resumed: false,
        viewed_ledger: false,
        viewed_report: false
      }
    };
    const row = this.db
      .prepare("SELECT value FROM app_state WHERE key = 'onboarding_state'")
      .get() as { value: string } | undefined;
    if (!row) return fallback;
    try {
      const parsed = JSON.parse(row.value) as Partial<typeof fallback>;
      const validModes = new Set(["sandbox", "local", "cloud"]);
      const validSteps = new Set(["welcome", "mode", "project", "task", "done"]);
      return {
        completed: Boolean(parsed.completed),
        dismissed: Boolean(parsed.dismissed),
        mode: parsed.mode && validModes.has(parsed.mode) ? parsed.mode : null,
        step: parsed.step && validSteps.has(parsed.step) ? parsed.step : "welcome",
        created_scope_id:
          typeof parsed.created_scope_id === "string" && parsed.created_scope_id.trim()
            ? parsed.created_scope_id.trim()
            : null,
        checklist: {
          saved_memory: Boolean(parsed.checklist?.saved_memory),
          recalled_memory: Boolean(parsed.checklist?.recalled_memory),
          checkpointed: Boolean(parsed.checklist?.checkpointed),
          resumed: Boolean(parsed.checklist?.resumed),
          viewed_ledger: Boolean(parsed.checklist?.viewed_ledger),
          viewed_report: Boolean(parsed.checklist?.viewed_report)
        }
      };
    } catch {
      return fallback;
    }
  }

  updateOnboardingState(patch: {
    completed?: boolean;
    dismissed?: boolean;
    mode?: "sandbox" | "local" | "cloud" | null;
    step?: "welcome" | "mode" | "project" | "task" | "done";
    created_scope_id?: string | null;
    checklist?: Partial<{
      saved_memory: boolean;
      recalled_memory: boolean;
      checkpointed: boolean;
      resumed: boolean;
      viewed_ledger: boolean;
      viewed_report: boolean;
    }>;
  }) {
    const current = this.getOnboardingState();
    const validModes = new Set(["sandbox", "local", "cloud"]);
    const validSteps = new Set(["welcome", "mode", "project", "task", "done"]);
    const next = {
      completed: typeof patch.completed === "boolean" ? patch.completed : current.completed,
      dismissed: typeof patch.dismissed === "boolean" ? patch.dismissed : current.dismissed,
      mode:
        patch.mode === null
          ? null
          : patch.mode && validModes.has(patch.mode)
            ? patch.mode
            : current.mode,
      step: patch.step && validSteps.has(patch.step) ? patch.step : current.step,
      created_scope_id:
        patch.created_scope_id === null
          ? null
          : typeof patch.created_scope_id === "string" && patch.created_scope_id.trim()
            ? patch.created_scope_id.trim()
            : current.created_scope_id,
      checklist: {
        saved_memory:
          typeof patch.checklist?.saved_memory === "boolean"
            ? patch.checklist.saved_memory
            : current.checklist.saved_memory,
        recalled_memory:
          typeof patch.checklist?.recalled_memory === "boolean"
            ? patch.checklist.recalled_memory
            : current.checklist.recalled_memory,
        checkpointed:
          typeof patch.checklist?.checkpointed === "boolean"
            ? patch.checklist.checkpointed
            : current.checklist.checkpointed,
        resumed:
          typeof patch.checklist?.resumed === "boolean"
            ? patch.checklist.resumed
            : current.checklist.resumed,
        viewed_ledger:
          typeof patch.checklist?.viewed_ledger === "boolean"
            ? patch.checklist.viewed_ledger
            : current.checklist.viewed_ledger,
        viewed_report:
          typeof patch.checklist?.viewed_report === "boolean"
            ? patch.checklist.viewed_report
            : current.checklist.viewed_report
      }
    };
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO app_state (key, value, updated_at)
         VALUES ('onboarding_state', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      )
      .run(JSON.stringify(next), now);
    return next;
  }

  /** Safely remove only the explicit onboarding sample project ("sandbox-demo"), never user projects. */
  resetOnboardingDemo(): { deleted_demo: boolean; onboarding: ReturnType<Store["getOnboardingState"]> } {
    const demoId = "sandbox-demo";
    let deletedDemo = false;
    const allRows = this.db.prepare("SELECT id FROM scopes").all() as Array<{ id: string }>;
    const hasDemo = allRows.some(r => r.id === demoId);
    if (hasDemo && allRows.length > 1) {
      const tx = this.db.transaction(() => {
        this.db.prepare("DELETE FROM memories_fts WHERE scope_id = ?").run(demoId);
        const info = this.db.prepare("DELETE FROM scopes WHERE id = ?").run(demoId);
        if (info.changes > 0) {
          this.scopes = this.scopes.filter(s => s !== demoId);
          this.recordAuditEvent(demoId, "ui", "tier_3_focused_gate", "scope_purged", {
            scope_id: demoId,
            decision: "purged_by_user"
          });
          return true;
        }
        return false;
      });
      deletedDemo = tx();
    } else if (hasDemo && allRows.length === 1) {
      // Clear only demo rows while keeping the sole required scope valid.
      this.db.prepare("DELETE FROM memories_fts WHERE scope_id = ?").run(demoId);
      this.db.prepare("DELETE FROM memories WHERE scope_id = ?").run(demoId);
      this.db.prepare("DELETE FROM project_files WHERE scope_id = ?").run(demoId);
      this.db.prepare("DELETE FROM handoff_packets WHERE scope_id = ?").run(demoId);
      this.db.prepare("DELETE FROM task_leases WHERE scope_id = ?").run(demoId);
      this.db.prepare("DELETE FROM messages WHERE scope_id = ?").run(demoId);
      deletedDemo = true;
    }
    const onboarding = this.updateOnboardingState({
      completed: false,
      dismissed: false,
      step: "welcome",
      mode: null,
      created_scope_id: null,
      checklist: {
        saved_memory: false,
        recalled_memory: false,
        checkpointed: false,
        resumed: false,
        viewed_ledger: false,
        viewed_report: false
      }
    });
    return { deleted_demo: deletedDemo, onboarding };
  }

  addCollabEntry(input: {
    scope_id: string;
    task_id: string;
    kind: CollabKind;
    role: CollabRole;
    agent_name: string;
    relay_mode: CollabRelayMode;
    status: CollabStatus;
    ref_id?: string | null;
    payload: Record<string, unknown>;
  }): CollabEntryRow {
    this.assertScope(input.scope_id);
    const taskId = input.task_id.trim();
    if (!taskId) throw new Error("task_id is required.");
    const agentName = input.agent_name.trim().slice(0, 80) || input.role;
    const refId = input.ref_id ? String(input.ref_id).trim() || null : null;
    if (refId) {
      const target = this.db
        .prepare("SELECT scope_id, task_id, kind, status FROM collab_entries WHERE id = ?")
        .get(refId) as
        | { scope_id: string; task_id: string; kind: CollabKind; status: CollabStatus }
        | undefined;
      if (!target || target.scope_id !== input.scope_id || target.task_id !== taskId) {
        throw new Error("Referenced entry does not belong to this project scope and task.");
      }
      if (target.status === "quarantined") {
        throw new Error("Cannot approve, reject, defer, or resolve a quarantined entry.");
      }
      if (input.kind === "founder_decision") {
        const decision = String(input.payload.decision ?? input.status);
        if (decision === "resolved_by_founder" && target.kind !== "disagreement") {
          throw new Error("resolved_by_founder must reference a disagreement entry.");
        }
        if (
          (decision === "approved" || decision === "rejected" || decision === "deferred") &&
          target.kind !== "agent_response"
        ) {
          throw new Error("Proposal decisions must reference an agent_response entry.");
        }
      }
    }
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const payloadJson = JSON.stringify(input.payload);
    const contentHash = sha256(
      JSON.stringify([
        input.scope_id,
        taskId,
        input.kind,
        input.role,
        agentName,
        input.relay_mode,
        input.status,
        refId,
        payloadJson,
        createdAt
      ])
    );

    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO collab_entries
            (id, scope_id, task_id, kind, role, agent_name, relay_mode, status, ref_id, payload_json, content_hash, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          input.scope_id,
          taskId,
          input.kind,
          input.role,
          agentName,
          input.relay_mode,
          input.status,
          refId,
          payloadJson,
          contentHash,
          createdAt
        );

      const action =
        input.status === "quarantined"
          ? "collab_quarantined"
          : input.kind === "founder_decision"
            ? "collab_decision"
            : "collab_recorded";
      this.recordAuditEvent(input.scope_id, "ui", "tier_1_ambient", action, {
        task_id: taskId,
        entry_id: id,
        kind: input.kind,
        role: input.role,
        relay_mode: input.relay_mode,
        status: input.status,
        ref_id: refId,
        decision: input.status
      });
    });
    tx();

    return {
      id,
      scope_id: input.scope_id,
      task_id: taskId,
      kind: input.kind,
      role: input.role,
      agent_name: agentName,
      relay_mode: input.relay_mode,
      status: input.status,
      ref_id: refId,
      payload: input.payload,
      content_hash: contentHash,
      created_at: createdAt
    };
  }

  listCollabEntries(scope: string, taskId: string): CollabEntryRow[] {
    this.assertScope(scope);
    const trimmed = taskId.trim();
    if (!trimmed) return [];
    const rows = this.db
      .prepare(
        `SELECT id, scope_id, task_id, kind, role, agent_name, relay_mode, status, ref_id, payload_json, content_hash, created_at
         FROM collab_entries
         WHERE scope_id = ? AND task_id = ?
         ORDER BY created_at ASC, rowid ASC`
      )
      .all(scope, trimmed) as Array<{
      id: string;
      scope_id: string;
      task_id: string;
      kind: CollabKind;
      role: CollabRole;
      agent_name: string;
      relay_mode: CollabRelayMode;
      status: CollabStatus;
      ref_id: string | null;
      payload_json: string;
      content_hash: string;
      created_at: string;
    }>;
    return rows.map(r => ({
      id: r.id,
      scope_id: r.scope_id,
      task_id: r.task_id,
      kind: r.kind,
      role: r.role,
      agent_name: r.agent_name,
      relay_mode: r.relay_mode,
      status: r.status,
      ref_id: r.ref_id,
      payload: JSON.parse(r.payload_json) as Record<string, unknown>,
      content_hash: r.content_hash,
      created_at: r.created_at
    }));
  }

  private assertScope(scope: string) {
    if (!this.hasScope(scope)) {
      throw new Error("Access denied: scope is not available to this Open Tuck instance.");
    }
  }

  /** Read-only check verifying SQLite FTS5 virtual table is queryable. */
  checkFts5(): boolean {
    try {
      this.db.prepare("SELECT count(*) AS n FROM memories_fts").get();
      return true;
    } catch {
      return false;
    }
  }

  close() {
    this.db.close();
  }
}
