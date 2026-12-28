import { existsSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { URL } from "node:url";
import {
  assertScopeAccess,
  AuthenticationRequiredError,
  createLocalPrincipal,
  requirePrincipal,
  ScopeAccessDeniedError,
  type Principal
} from "./authz.js";
import {
  ALL_DATA_CATEGORIES,
  ALL_POLICY_ACTIONS,
  defaultPolicy,
  dispatchThroughPolicyEngine,
  scanForPromptInjection,
  scanText,
  type DataCategory,
  type DestinationType,
  type JitDecision,
  type PolicyAction,
  type PolicyMatrix
} from "./policy.js";
import {
  buildMcpClientConfigs,
  getProviderView,
  invokeProviderAdapter,
  listProviders,
  testProviderConnection,
  updateProviderConfig
} from "./providers/registry.js";
import { extractLocalDocumentText } from "./extract.js";
import {
  buildCollabBriefMarkdown,
  parseAgentResponseInput,
  REPLY_TEMPLATE_MARKDOWN,
  summarizeCollabEntries,
  type CollabKind,
  type CollabRelayMode,
  type CollabRole,
  type CollabStatus,
  type CriterionStatus
} from "./collab.js";
import { ConflictError, resolveDefaultDbPath, Store } from "./store.js";
import { renderWorkspaceHtml } from "./ui.js";

export type OpenTuckServerOptions = {
  store: Store;
  dbPath?: string;
  host?: string;
  port?: number;
  /** Trusted identity resolver. Remote implementations must derive this from verified credentials. */
  resolvePrincipal?: (req: IncomingMessage) => Principal | null | Promise<Principal | null>;
  /** Optional custom provider executor (used by tests; production uses src/providers/registry.ts). */
  invokeProvider?: (
    destination: { id: string; name: string; type: DestinationType },
    payload: string
  ) => Promise<string>;
};

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_EXTRACT_BODY_BYTES = 7 * 1024 * 1024;
const __dirname = dirname(fileURLToPath(import.meta.url));
const MCP_ENTRYPOINT = join(__dirname, "index.js");

function assertLoopbackHost(host: string) {
  if (!LOOPBACK_HOSTS.has(host)) {
    throw new Error(
      `Refusing to bind Open Tuck UI to non-loopback host "${host}". Use 127.0.0.1 for local-first safety.`
    );
  }
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    return LOOPBACK_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
    "cache-control": "no-store"
  });
  res.end(payload);
}

function sendHtml(res: ServerResponse, html: string) {
  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
    "content-security-policy":
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'",
    "cache-control": "no-store"
  });
  res.end(html);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderPrintableReport(evidence: ReturnType<Store["exportEvidence"]>): string {
  const actionRows = Object.entries(evidence.counts_by_action)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td class="num">${v}</td></tr>`)
    .join("");
  const decisionRows = Object.entries(evidence.counts_by_decision)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td class="num">${v}</td></tr>`)
    .join("");
  const eventRows = evidence.events
    .slice(-50)
    .map(
      ev =>
        `<tr><td class="mono">#${ev.seq}</td><td class="mono">${escapeHtml(ev.ts.slice(0, 19).replace("T", " "))}Z</td><td>${escapeHtml(ev.destination)}</td><td>${escapeHtml(ev.action)}</td><td class="mono">${escapeHtml(ev.row_hash.slice(0, 12))}…</td></tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Open Tuck Evidence Report: ${escapeHtml(evidence.scope_id)}</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0A0B0E; background: #FAFAFA; margin: 0; padding: 32px; }
    .sheet { max-width: 900px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E4E4E7; border-radius: 12px; padding: 32px; }
    .head { display: flex; justify-content: space-between; align-items: start; border-bottom: 1px solid #E4E4E7; padding-bottom: 18px; margin-bottom: 20px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
    .kpi { border: 1px solid #E4E4E7; border-radius: 8px; padding: 12px; background: #FAFAFA; }
    .kpi .v { font-size: 20px; font-weight: 700; margin-top: 4px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #52525B; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid #E4E4E7; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
    .note { margin-top: 20px; padding: 12px; border: 1px solid #D97706; background: #FFFBEB; border-radius: 8px; font-size: 12px; color: #78350F; }
    .print-btn { padding: 8px 14px; border-radius: 8px; border: 1px solid #0A0B0E; background: #0A0B0E; color: #FFFFFF; cursor: pointer; }
    @media print { .print-btn { display: none; } body { padding: 0; background: #fff; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="label">Open Tuck · Evidence Report</div>
        <h1 style="margin:6px 0 4px;">Project: ${escapeHtml(evidence.scope_id)}</h1>
        <div style="font-size:12px;color:#52525B;">Generated ${escapeHtml(new Date().toISOString())} · Window: ${escapeHtml(evidence.window.from ?? "start")} to ${escapeHtml(evidence.window.to ?? "now")}</div>
      </div>
      <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </div>
    <div class="kpis">
      <div class="kpi"><div class="label">Events in report</div><div class="v">${evidence.total_events}</div></div>
      <div class="kpi"><div class="label">Totals reconciled</div><div class="v" style="color:${evidence.counts_reconciled ? "#059669" : "#DC2626"}">${evidence.counts_reconciled ? "Exact" : "Mismatch"}</div></div>
      <div class="kpi"><div class="label">Ledger integrity</div><div class="v" style="color:${evidence.chain_valid ? "#059669" : "#DC2626"}">${evidence.chain_valid ? "Verified" : "Failed"}</div></div>
      <div class="kpi"><div class="label">Total chain checked</div><div class="v">${evidence.chain_checked_total}</div></div>
    </div>
    <div class="grid">
      <div>
        <div class="label">By Action (reconciled)</div>
        <table><thead><tr><th>Action</th><th class="num">Count</th></tr></thead><tbody>${actionRows || "<tr><td colspan='2'>No events</td></tr>"}</tbody></table>
      </div>
      <div>
        <div class="label">By Decision (reconciled)</div>
        <table><thead><tr><th>Decision</th><th class="num">Count</th></tr></thead><tbody>${decisionRows || "<tr><td colspan='2'>No events</td></tr>"}</tbody></table>
      </div>
    </div>
    <div class="label">Recent Events (latest 50 of ${evidence.total_events}; raw blocked secrets are never logged)</div>
    <table>
      <thead><tr><th>Seq</th><th>Timestamp (UTC)</th><th>Destination</th><th>Action</th><th>Hash</th></tr></thead>
      <tbody>${eventRows || "<tr><td colspan='5'>No events recorded in this window.</td></tr>"}</tbody>
    </table>
    <div class="note"><strong>Coverage boundary:</strong> ${escapeHtml(evidence.boundary_note)}</div>
  </div>
</body>
</html>`;
}

async function readJsonBody(req: IncomingMessage, maxBytes = MAX_BODY_BYTES): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error("Request body too large.");
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function errorStatus(err: unknown): number {
  if (err instanceof ConflictError) return 409;
  if (err instanceof AuthenticationRequiredError) return 401;
  if (err instanceof ScopeAccessDeniedError) return 403;
  if (err instanceof Error && /Access denied/i.test(err.message)) return 403;
  return 400;
}

/**
 * Localhost-only Open Tuck UI & API server.
 * All outbound model dispatches MUST pass through dispatchThroughPolicyEngine.
 */
export function createOpenTuckServer(options: OpenTuckServerOptions) {
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 3141;
  assertLoopbackHost(host);

  const store = options.store;
  const dbPath = options.dbPath ?? resolveDefaultDbPath();
  const hasCustomResolver = typeof options.resolvePrincipal === "function";

  // The default local identity is trusted only because this server refuses non-loopback binds.
  const resolvePrincipal =
    options.resolvePrincipal ??
    (() => createLocalPrincipal(store.listScopes().map(scope => scope.id)));

  const server = createServer(async (req, res) => {
    const method = req.method ?? "GET";
    const parsed = new URL(req.url ?? "/", `http://${host}:${port}`);
    const pathname = parsed.pathname;

    try {
      // Mitigate browser-based CSRF against loopback API mutations.
      if (method !== "GET" && method !== "HEAD" && !isAllowedOrigin(req.headers.origin)) {
        sendJson(res, 403, { error: "Cross-origin requests to the local Open Tuck API are blocked." });
        return;
      }

      if (method === "GET" && pathname === "/") {
        sendHtml(res, renderWorkspaceHtml());
        return;
      }

      if (method === "GET" && pathname === "/api/health") {
        const chain = store.verifyAuditChain();
        sendJson(res, 200, {
          ok: true,
          bind: host,
          port,
          version: "0.1.0",
          chain_valid: chain.valid,
          total_events: chain.count
        });
        return;
      }

      // First-run onboarding state (local-only, persisted in SQLite app_state)
      if (method === "GET" && pathname === "/api/onboarding") {
        const onboarding = store.getOnboardingState();
        sendJson(res, 200, {
          onboarding,
          scopes_count: store.listScopes().length
        });
        return;
      }

      if (method === "PATCH" && pathname === "/api/onboarding") {
        const principal = requirePrincipal(await resolvePrincipal(req));
        if (hasCustomResolver && principal.kind !== "local") {
          sendJson(res, 403, { error: "Onboarding settings are restricted to the local workspace owner." });
          return;
        }
        const body = await readJsonBody(req);
        const onboarding = store.updateOnboardingState({
          completed: typeof body.completed === "boolean" ? body.completed : undefined,
          dismissed: typeof body.dismissed === "boolean" ? body.dismissed : undefined,
          mode:
            body.mode === null || body.mode === "sandbox" || body.mode === "local" || body.mode === "cloud"
              ? body.mode
              : undefined,
          step:
            body.step === "welcome" ||
            body.step === "mode" ||
            body.step === "project" ||
            body.step === "task" ||
            body.step === "done"
              ? body.step
              : undefined,
          created_scope_id:
            body.created_scope_id === null || typeof body.created_scope_id === "string"
              ? body.created_scope_id
              : undefined,
          checklist:
            body.checklist && typeof body.checklist === "object"
              ? (body.checklist as Record<string, boolean>)
              : undefined
        });
        sendJson(res, 200, { onboarding });
        return;
      }

      if (method === "POST" && pathname === "/api/onboarding/reset-demo") {
        const principal = requirePrincipal(await resolvePrincipal(req));
        if (hasCustomResolver && principal.kind !== "local") {
          sendJson(res, 403, { error: "Resetting demo data is restricted to the local workspace owner." });
          return;
        }
        const result = store.resetOnboardingDemo();
        sendJson(res, 200, result);
        return;
      }

      // Scopes / Projects
      if (method === "GET" && pathname === "/api/scopes") {
        const principal = requirePrincipal(await resolvePrincipal(req));
        const allowed = new Set(principal.scopeIds);
        sendJson(res, 200, {
          scopes: store.listScopes().filter(scope => allowed.has(scope.id))
        });
        return;
      }

      if (method === "POST" && pathname === "/api/scopes") {
        const principal = requirePrincipal(await resolvePrincipal(req));
        if (hasCustomResolver && principal.kind !== "local") {
          sendJson(res, 403, { error: "Creating scopes is restricted to the local workspace owner." });
          return;
        }
        const body = await readJsonBody(req);
        const created = store.createScope({
          id: String(body.id ?? ""),
          name: body.name !== undefined ? String(body.name) : undefined,
          description: body.description !== undefined ? String(body.description) : undefined,
          instructions: body.instructions !== undefined ? String(body.instructions) : undefined
        });
        sendJson(res, 201, { scope: created });
        return;
      }

      if (method === "PATCH" && pathname.startsWith("/api/scopes/")) {
        const scopeId = decodeURIComponent(pathname.slice("/api/scopes/".length));
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const body = await readJsonBody(req);
        const updated = store.updateScope(scopeId, {
          name: body.name !== undefined ? String(body.name) : undefined,
          description: body.description !== undefined ? String(body.description) : undefined,
          instructions: body.instructions !== undefined ? String(body.instructions) : undefined
        });
        sendJson(res, 200, { scope: updated });
        return;
      }

      // Dashboard-only destructive project purge (never exposed to MCP tools)
      if (method === "DELETE" && pathname.startsWith("/api/scopes/")) {
        const principal = requirePrincipal(await resolvePrincipal(req));
        if (hasCustomResolver && principal.kind !== "local") {
          sendJson(res, 403, { error: "Deleting scopes is restricted to the local workspace owner." });
          return;
        }
        const scopeId = decodeURIComponent(pathname.slice("/api/scopes/".length));
        assertScopeAccess(principal, scopeId);
        const deleted = store.purgeScope(scopeId);
        sendJson(res, deleted ? 200 : 404, deleted ? { deleted: true, id: scopeId } : { error: "Scope not found." });
        return;
      }

      // Persistent sanitized workspace messages
      if (method === "GET" && pathname === "/api/messages") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId) {
          sendJson(res, 400, { error: "scope_id is required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        sendJson(res, 200, { scope_id: scopeId, messages: store.listMessages(scopeId) });
        return;
      }

      if (method === "DELETE" && pathname === "/api/messages") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId) {
          sendJson(res, 400, { error: "scope_id is required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const cleared = store.clearMessages(scopeId);
        sendJson(res, 200, { cleared, scope_id: scopeId });
        return;
      }

      // Memories
      if (method === "GET" && pathname === "/api/memories") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        const query = parsed.searchParams.get("query") ?? "";
        const statusParam = parsed.searchParams.get("status") ?? "active";
        const limit = Number(parsed.searchParams.get("limit") ?? "20");
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const boundedLimit = Number.isFinite(limit) ? limit : 20;
        const memories =
          statusParam === "quarantined" || statusParam === "all"
            ? store.listMemories(scopeId, { status: statusParam, query, limit: boundedLimit })
            : store.recall(scopeId, query, boundedLimit);
        sendJson(res, 200, { scope_id: scopeId, memories });
        return;
      }

      if (method === "POST" && pathname === "/api/memories") {
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const title = String(body.title ?? "").trim();
        const content = String(body.content ?? "").trim();
        const source = String(body.source ?? "ui").trim() || "ui";

        if (!scopeId || !title || !content) {
          sendJson(res, 400, { error: "scope_id, title, and content are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const combined = title + "\n" + content;
        const scan = scanText(combined);
        if (!scan.allowed) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "save_blocked", {
            decision: "blocked"
          });
          sendJson(res, 400, { error: scan.reason, blocked: true });
          return;
        }
        const injections = scanForPromptInjection(combined);
        if (injections.length > 0 && body.allow_quarantined !== true) {
          const quarantined = store.saveQuarantined(scopeId, title, content, source, "prompt_injection_indicator");
          sendJson(res, 201, {
            ...quarantined,
            quarantined: true,
            warning: "Saved to quarantine for review because prompt-injection-like text was detected."
          });
          return;
        }
        const saved = store.save(scopeId, title, content, source);
        sendJson(res, 201, saved);
        return;
      }

      if (method === "PATCH" && pathname.startsWith("/api/memories/")) {
        const memoryId = decodeURIComponent(pathname.slice("/api/memories/".length));
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const title = String(body.title ?? "").trim();
        const content = String(body.content ?? "").trim();
        if (!scopeId || !memoryId || !title || !content) {
          sendJson(res, 400, { error: "scope_id, memory id, title, and content are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const scan = scanText(title + "\n" + content);
        if (!scan.allowed) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "save_blocked", {
            memory_id: memoryId,
            decision: "blocked"
          });
          sendJson(res, 400, { error: scan.reason, blocked: true });
          return;
        }
        const updated = store.updateMemory(scopeId, memoryId, { title, content });
        if (!updated) {
          sendJson(res, 404, { error: "Memory not found in this scope." });
          return;
        }
        const editInjections = scanForPromptInjection(title + "\n" + content);
        if (editInjections.length > 0) {
          store.setMemoryStatus(scopeId, memoryId, "quarantined");
          sendJson(res, 200, {
            ...updated,
            status: "quarantined",
            quarantined: true,
            warning: "Moved to quarantine for review because prompt-injection-like text was detected."
          });
          return;
        }
        sendJson(res, 200, updated);
        return;
      }

      if (method === "POST" && pathname.endsWith("/status") && pathname.startsWith("/api/memories/")) {
        const memoryId = decodeURIComponent(
          pathname.slice("/api/memories/".length, -"/status".length)
        );
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const nextStatus = body.status === "quarantined" ? "quarantined" : body.status === "active" ? "active" : null;
        if (!scopeId || !memoryId || !nextStatus) {
          sendJson(res, 400, { error: "scope_id, memory id, and valid status ('active' or 'quarantined') are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const changed = store.setMemoryStatus(scopeId, memoryId, nextStatus);
        if (!changed) {
          sendJson(res, 404, { error: "Memory not found in this scope." });
          return;
        }
        sendJson(res, 200, { id: memoryId, scope_id: scopeId, status: nextStatus });
        return;
      }

      // Dashboard-only destructive deletion (never exposed to MCP tools)
      if (method === "DELETE" && pathname.startsWith("/api/memories/")) {
        const memoryId = decodeURIComponent(pathname.slice("/api/memories/".length));
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId || !memoryId) {
          sendJson(res, 400, { error: "scope_id and memory id are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const removed = store.purgeMemory(scopeId, memoryId);
        if (!removed) {
          sendJson(res, 404, { error: "Memory not found in this scope." });
          return;
        }
        sendJson(res, 200, { deleted: true, id: memoryId, scope_id: scopeId });
        return;
      }

      // Project Files / Artifacts (plain text / code extracted locally)
      if (method === "GET" && pathname === "/api/files") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId) {
          sendJson(res, 400, { error: "scope_id is required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        sendJson(res, 200, { scope_id: scopeId, files: store.listProjectFiles(scopeId) });
        return;
      }

      if (method === "POST" && pathname === "/api/files") {
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const name = String(body.name ?? "").trim();
        const content = String(body.content ?? "");
        const mimeType = body.mime_type ? String(body.mime_type) : "text/plain";
        if (!scopeId || !name || !content) {
          sendJson(res, 400, { error: "scope_id, name, and content are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const scan = scanText(name + "\n" + content);
        if (!scan.allowed) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "file_blocked", {
            name,
            decision: "blocked"
          });
          sendJson(res, 400, { error: scan.reason, blocked: true });
          return;
        }
        const injections = scanForPromptInjection(content);
        const saved = store.saveProjectFile(scopeId, {
          name,
          mime_type: mimeType,
          content,
          status: injections.length > 0 ? "quarantined" : "active"
        });
        sendJson(res, 201, { file: saved, quarantined: injections.length > 0 });
        return;
      }

      if (method === "POST" && pathname === "/api/files/extract") {
        const body = await readJsonBody(req, MAX_EXTRACT_BODY_BYTES);
        const scopeId = String(body.scope_id ?? "").trim();
        const name = String(body.name ?? "").trim();
        const mimeType = body.mime_type ? String(body.mime_type) : "application/octet-stream";
        const contentBase64 = String(body.content_base64 ?? "");
        if (!scopeId || !name || !contentBase64) {
          sendJson(res, 400, { error: "scope_id, name, and content_base64 are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const data = Buffer.from(contentBase64, "base64");
        const extracted = extractLocalDocumentText(name, data);
        if (!extracted.text) {
          sendJson(res, 422, {
            error: extracted.warning || "No readable text could be extracted from this document.",
            format: extracted.format
          });
          return;
        }
        const scan = scanText(name + "\n" + extracted.text);
        if (!scan.allowed) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "file_blocked", {
            name,
            format: extracted.format,
            decision: "blocked"
          });
          sendJson(res, 400, { error: scan.reason, blocked: true, format: extracted.format });
          return;
        }
        const injections = scanForPromptInjection(extracted.text);
        const saved = store.saveProjectFile(scopeId, {
          name,
          mime_type: mimeType,
          content: extracted.text,
          status: injections.length > 0 ? "quarantined" : "active"
        });
        sendJson(res, 201, {
          file: saved,
          format: extracted.format,
          warning: extracted.warning ?? null,
          quarantined: injections.length > 0
        });
        return;
      }

      if (method === "DELETE" && pathname.startsWith("/api/files/")) {
        const fileId = decodeURIComponent(pathname.slice("/api/files/".length));
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId || !fileId) {
          sendJson(res, 400, { error: "scope_id and file id are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const removed = store.purgeProjectFile(scopeId, fileId);
        if (!removed) {
          sendJson(res, 404, { error: "File not found in this scope." });
          return;
        }
        sendJson(res, 200, { deleted: true, id: fileId, scope_id: scopeId });
        return;
      }

      // Tasks & Continuity
      if (method === "GET" && pathname === "/api/tasks") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId) {
          sendJson(res, 400, { error: "scope_id is required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        sendJson(res, 200, { scope_id: scopeId, tasks: store.listTasks(scopeId) });
        return;
      }

      if (method === "GET" && pathname.startsWith("/api/tasks/") && pathname.endsWith("/versions")) {
        const taskId = decodeURIComponent(pathname.slice("/api/tasks/".length, -"/versions".length));
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId || !taskId) {
          sendJson(res, 400, { error: "scope_id and task_id are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        sendJson(res, 200, {
          scope_id: scopeId,
          task_id: taskId,
          versions: store.listPacketVersions(scopeId, taskId),
          lease: store.getLease(scopeId, taskId) ?? null
        });
        return;
      }

      if (method === "POST" && pathname === "/api/leases/release") {
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const taskId = String(body.task_id ?? "").trim();
        if (!scopeId || !taskId) {
          sendJson(res, 400, { error: "scope_id and task_id are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const released = store.releaseLease(scopeId, taskId);
        sendJson(res, 200, { released, scope_id: scopeId, task_id: taskId });
        return;
      }

      if (method === "POST" && pathname === "/api/checkpoint") {
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const taskId = String(body.task_id ?? "").trim();
        const ownerId = String(body.owner_id ?? "ui").trim() || "ui";
        const expectedVersion = Number(body.expected_version ?? 0);
        const goal = String(body.goal ?? "").trim();

        if (!scopeId || !taskId || !goal) {
          sendJson(res, 400, { error: "scope_id, task_id, and goal are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const input = {
          task_id: taskId,
          scope_id: scopeId,
          goal,
          locked_decisions: Array.isArray(body.locked_decisions)
            ? body.locked_decisions.map(String).filter(Boolean)
            : [],
          last_completed: String(body.last_completed ?? ""),
          open_steps: Array.isArray(body.open_steps) ? body.open_steps.map(String).filter(Boolean) : [],
          artifacts: Array.isArray(body.artifacts) ? body.artifacts.map(String).filter(Boolean) : [],
          verification: String(body.verification ?? "")
        };
        const scan = scanText(JSON.stringify(input));
        if (!scan.allowed) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "checkpoint_blocked", {
            task_id: taskId,
            decision: "blocked"
          });
          sendJson(res, 400, { error: scan.reason, blocked: true });
          return;
        }
        const packet = store.checkpoint(input, ownerId, expectedVersion, Number(body.lease_duration_ms ?? 60_000));
        sendJson(res, 201, { packet, lease: store.getLease(scopeId, taskId) });
        return;
      }

      if (method === "GET" && pathname === "/api/resume") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        const taskId = parsed.searchParams.get("task_id") ?? "";
        if (!scopeId || !taskId) {
          sendJson(res, 400, { error: "scope_id and task_id are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const packet = store.resume(scopeId, taskId);
        const lease = store.getLease(scopeId, taskId);
        sendJson(res, 200, { packet, lease });
        return;
      }

      // Three-agent human-relayed collaboration record (local UI/REST only; MCP contract unchanged)
      const buildCollabPayload = (scopeId: string, taskId: string) => {
        const entries = store.listCollabEntries(scopeId, taskId);
        const summary = summarizeCollabEntries(scopeId, taskId, entries);
        const rawPacket = store.resume(scopeId, taskId);
        const packetSafe = rawPacket && scanText(JSON.stringify(rawPacket)).allowed;
        if (rawPacket && !packetSafe) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "collab_recall_blocked", {
            task_id: taskId,
            source: "checkpoint",
            decision: "blocked"
          });
        }
        const packet = packetSafe ? rawPacket : null;
        const query = summary.task_spec?.objective || packet?.goal || "";
        const rawMemories = store.recall(scopeId, query, 6);
        const contextMemories: Array<{ title: string; source: string; snippet: string }> = [];
        let blockedMemoryCount = 0;
        for (const m of rawMemories) {
          if (!scanText(m.title + "\n" + m.content).allowed) {
            blockedMemoryCount += 1;
            continue;
          }
          contextMemories.push({
            title: m.title,
            source: m.source,
            snippet: m.content.replace(/\s+/g, " ").trim().slice(0, 180)
          });
        }
        if (blockedMemoryCount > 0) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "collab_recall_blocked", {
            task_id: taskId,
            source: "memory",
            blocked_count: blockedMemoryCount,
            decision: "blocked"
          });
        }
        const brief_markdown = buildCollabBriefMarkdown({
          summary,
          checkpoint: packet
            ? {
                version: packet.version,
                goal: packet.goal,
                last_completed: packet.last_completed,
                open_steps: packet.open_steps,
                artifacts: packet.artifacts,
                verification: packet.verification,
                packet_hash: packet.packet_hash,
                created_at: packet.created_at
              }
            : null,
          contextMemories
        });
        return {
          summary,
          checkpoint: packet,
          context_memories: contextMemories,
          reply_template: REPLY_TEMPLATE_MARKDOWN,
          brief_markdown
        };
      };

      if (method === "GET" && pathname === "/api/collab") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        const taskId = parsed.searchParams.get("task_id") ?? "";
        if (!scopeId || !taskId) {
          sendJson(res, 400, { error: "scope_id and task_id are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        sendJson(res, 200, buildCollabPayload(scopeId, taskId));
        return;
      }

      if (method === "GET" && pathname === "/api/collab/brief") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        const taskId = parsed.searchParams.get("task_id") ?? "";
        const format = parsed.searchParams.get("format") ?? "md";
        if (!scopeId || !taskId) {
          sendJson(res, 400, { error: "scope_id and task_id are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const data = buildCollabPayload(scopeId, taskId);
        if (format === "json") {
          sendJson(res, 200, data);
        } else {
          res.writeHead(200, {
            "content-type": "text/markdown; charset=utf-8",
            "x-content-type-options": "nosniff",
            "cache-control": "no-store"
          });
          res.end(data.brief_markdown);
        }
        return;
      }

      if (method === "POST" && pathname === "/api/collab/entries") {
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const taskId = String(body.task_id ?? "").trim();
        const kind = String(body.kind ?? "").trim() as CollabKind;
        const validKinds: CollabKind[] = [
          "task_spec",
          "agent_response",
          "disagreement",
          "founder_decision",
          "execution_evidence"
        ];
        if (!scopeId || !taskId || !validKinds.includes(kind)) {
          sendJson(res, 400, {
            error: "scope_id, task_id, and a valid kind are required."
          });
          return;
        }
        const principal = await resolvePrincipal(req);
        assertScopeAccess(principal, scopeId);

        // Scan task_id first so raw secrets in task_id never leak into DB or audit logs.
        const taskIdScan = scanText(taskId);
        if (!taskIdScan.allowed) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "collab_blocked", {
            task_id: "[blocked]",
            kind,
            decision: "blocked"
          });
          sendJson(res, 400, { error: taskIdScan.reason, blocked: true });
          return;
        }

        const validRoles: CollabRole[] = ["antigravity", "chatgpt", "gemini", "founder"];
        const requestedRole = String(body.role ?? "").trim().toLowerCase() as CollabRole;
        // HTTP/UI callers must never forge mcp_tool provenance.
        const validHttpRelays: CollabRelayMode[] = ["manual_relay", "local_ui", "builder_session"];
        const rawRelayInput = body.relay_mode !== undefined ? String(body.relay_mode).trim() : "";
        if (rawRelayInput && !validHttpRelays.includes(rawRelayInput as CollabRelayMode)) {
          sendJson(res, 400, {
            error: "Invalid relay_mode for HTTP submission. Use manual_relay, local_ui, or builder_session."
          });
          return;
        }
        const requestedRelay = rawRelayInput as CollabRelayMode;
        const toList = (v: unknown): string[] =>
          Array.isArray(v)
            ? v.map(String).map(s => s.trim()).filter(Boolean)
            : typeof v === "string"
              ? v
                  .split(/\r?\n|;/)
                  .map(s => s.replace(/^[-*]\s*/, "").trim())
                  .filter(Boolean)
              : [];

        let role: CollabRole = validRoles.includes(requestedRole) ? requestedRole : "founder";
        let relayMode: CollabRelayMode = requestedRelay || "manual_relay";
        let agentName = String(body.agent_name ?? "").trim();
        let status: CollabStatus = "active";
        let refId: string | null = body.ref_id ? String(body.ref_id).trim() || null : null;
        let payload: Record<string, unknown> = {};
        let rawTextForScan = "";

        if (kind === "task_spec") {
          const objective = String(body.objective ?? "").trim();
          if (!objective) {
            sendJson(res, 400, { error: "objective is required for task_spec." });
            return;
          }
          role = "founder";
          relayMode = "local_ui";
          agentName = agentName || "Founder";
          status = "active";
          payload = {
            objective,
            context_notes: String(body.context_notes ?? "").trim(),
            constraints: toList(body.constraints),
            acceptance_criteria: toList(body.acceptance_criteria)
          };
        } else if (kind === "agent_response") {
          const rawText = typeof body.raw_text === "string" ? body.raw_text : "";
          rawTextForScan = rawText;
          const parsedReply = rawText.trim()
            ? parseAgentResponseInput(rawText)
            : {
                summary: String(body.summary ?? "").trim(),
                proposal: String(body.proposal ?? "").trim(),
                risks: toList(body.risks),
                disagreements: toList(body.disagreements),
                verification_notes: String(body.verification_notes ?? "").trim(),
                artifacts: toList(body.artifacts)
              };
          if (!parsedReply.summary && !parsedReply.proposal) {
            sendJson(res, 400, { error: "summary or proposal (or raw_text) is required." });
            return;
          }
          if (role === "founder") role = "chatgpt";
          // Never imply direct ChatGPT/Gemini integration when pasted via UI.
          if (!requestedRelay) {
            relayMode = role === "antigravity" ? "builder_session" : "manual_relay";
          }
          agentName =
            agentName ||
            (role === "chatgpt" ? "ChatGPT" : role === "gemini" ? "Gemini" : "Antigravity");
          // Agent recommendations are NEVER automatically approved.
          status = "proposed";
          payload = parsedReply;
        } else if (kind === "disagreement") {
          const topic = String(body.topic ?? "").trim();
          const positions = toList(body.positions);
          if (!topic || positions.length === 0) {
            sendJson(res, 400, { error: "topic and positions are required for disagreement." });
            return;
          }
          if (!requestedRelay) relayMode = "manual_relay";
          agentName = agentName || role;
          status = "open";
          payload = {
            topic,
            positions,
            impact: String(body.impact ?? "").trim()
          };
        } else if (kind === "founder_decision") {
          if (hasCustomResolver && (!principal || principal.kind !== "local")) {
            sendJson(res, 403, { error: "Founder decisions are restricted to the local workspace owner." });
            return;
          }
          const allowedDecisions = ["approved", "rejected", "deferred", "resolved_by_founder"];
          const decision = String(body.decision ?? "").trim();
          const summary = String(body.summary ?? "").trim();
          const rationale = String(body.rationale ?? "").trim();
          if (!allowedDecisions.includes(decision) || (!summary && !rationale)) {
            sendJson(res, 400, {
              error: "Valid decision and summary/rationale are required for founder_decision."
            });
            return;
          }
          role = "founder";
          relayMode = "local_ui";
          agentName = agentName || "Founder";
          status = decision as CollabStatus;
          payload = { decision, summary, rationale };
        } else if (kind === "execution_evidence") {
          const summary = String(body.summary ?? "").trim();
          if (!summary) {
            sendJson(res, 400, { error: "summary is required for execution_evidence." });
            return;
          }
          role = validRoles.includes(requestedRole) ? requestedRole : "antigravity";
          relayMode = requestedRelay || "builder_session";
          agentName = agentName || "Antigravity";
          status = "active";
          const allowedCrit: CriterionStatus[] = ["pending", "met", "partial", "not_met"];
          const criteriaStatus: Record<string, CriterionStatus> = {};
          if (body.criteria_status && typeof body.criteria_status === "object") {
            for (const [k, v] of Object.entries(body.criteria_status as Record<string, unknown>)) {
              const s = String(v) as CriterionStatus;
              if (allowedCrit.includes(s)) criteriaStatus[k] = s;
            }
          }
          payload = {
            summary,
            artifacts: toList(body.artifacts),
            tests_run: String(body.tests_run ?? "").trim(),
            pr_or_commit: String(body.pr_or_commit ?? "").trim(),
            criteria_status: criteriaStatus,
            deviations: String(body.deviations ?? "").trim()
          };
        }

        const serialized = JSON.stringify(payload);
        const scanTarget = `${agentName}\n${rawTextForScan}\n${serialized}`;
        const scan = scanText(scanTarget);
        if (!scan.allowed) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "collab_blocked", {
            task_id: taskId,
            kind,
            decision: "blocked"
          });
          sendJson(res, 400, { error: scan.reason, blocked: true });
          return;
        }

        if (kind === "agent_response" || kind === "disagreement") {
          const injections = scanForPromptInjection(scanTarget);
          if (injections.length > 0) {
            status = "quarantined";
          }
        }

        const entry = store.addCollabEntry({
          scope_id: scopeId,
          task_id: taskId,
          kind,
          role,
          agent_name: agentName,
          relay_mode: relayMode,
          status,
          ref_id: refId,
          payload
        });
        sendJson(res, 201, {
          entry,
          quarantined: entry.status === "quarantined",
          ...buildCollabPayload(scopeId, taskId)
        });
        return;
      }

      // Policies & Remembered Choices
      if (method === "GET" && pathname === "/api/policies") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId) {
          sendJson(res, 400, { error: "scope_id is required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        sendJson(res, 200, {
          scope_id: scopeId,
          categories: ALL_DATA_CATEGORIES,
          actions: ALL_POLICY_ACTIONS,
          policies: store.getPolicies(scopeId)
        });
        return;
      }

      if (method === "PATCH" && pathname === "/api/policies") {
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const destType: DestinationType = body.destination_type === "cloud" ? "cloud" : "local";
        const category = String(body.category ?? "") as DataCategory;
        const action = String(body.action ?? "") as PolicyAction;
        if (
          !scopeId ||
          !ALL_DATA_CATEGORIES.includes(category) ||
          !ALL_POLICY_ACTIONS.includes(action)
        ) {
          sendJson(res, 400, { error: "Valid scope_id, category, and action are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const policies = store.setPolicyRule(scopeId, destType, category, action);
        sendJson(res, 200, { scope_id: scopeId, policies });
        return;
      }

      if (method === "POST" && pathname === "/api/policies/remember") {
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const destId = String(body.destination_id ?? "").trim();
        const destType: DestinationType = body.destination_type === "cloud" ? "cloud" : "local";
        const category = String(body.category ?? "") as DataCategory;
        const action = String(body.action ?? "") as PolicyAction;
        if (
          !scopeId ||
          !destId ||
          !ALL_DATA_CATEGORIES.includes(category) ||
          !ALL_POLICY_ACTIONS.includes(action)
        ) {
          sendJson(res, 400, { error: "Valid scope_id, destination_id, category, and action are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const policies = store.rememberChoice(scopeId, destId, destType, category, action);
        sendJson(res, 200, { scope_id: scopeId, policies });
        return;
      }

      if (method === "DELETE" && pathname === "/api/policies/remember") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        const destId = parsed.searchParams.get("destination_id") ?? "";
        const category = (parsed.searchParams.get("category") ?? "") as DataCategory;
        if (!scopeId || !destId || !ALL_DATA_CATEGORIES.includes(category)) {
          sendJson(res, 400, { error: "Valid scope_id, destination_id, and category are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const policies = store.revokeRememberedChoice(scopeId, destId, category);
        sendJson(res, 200, { scope_id: scopeId, policies });
        return;
      }

      // Providers & Separate MCP Client Guides
      if (method === "GET" && pathname === "/api/providers") {
        const principal = requirePrincipal(await resolvePrincipal(req));
        const allowedScopes = store
          .listScopes()
          .map(s => s.id)
          .filter(id => principal.scopeIds.includes(id));
        sendJson(res, 200, {
          providers: listProviders(store),
          mcp_clients: buildMcpClientConfigs({
            dbPath,
            scopes: allowedScopes.length ? allowedScopes : ["demo-client"],
            commandPath: MCP_ENTRYPOINT
          }),
          secret_storage_note:
            "Environment variables are preferred. Optional UI-entered keys are encrypted locally using AES-256-GCM; master key uses native OS keychain (macOS Keychain / Linux secret-tool / Windows DPAPI) when available and OPENTUCK_KEYCHAIN != off, falling back to a 0600 .keystore file beside the SQLite database."
        });
        return;
      }

      if (method === "POST" && pathname === "/api/mcp/selftest") {
        requirePrincipal(await resolvePrincipal(req));
        const entrypointExists = existsSync(MCP_ENTRYPOINT);
        const lockedTools = [
          "vouch_list_scopes",
          "vouch_recall",
          "vouch_save",
          "vouch_checkpoint",
          "vouch_resume",
          "vouch_flag_status"
        ];
        sendJson(res, 200, {
          ok: entrypointExists,
          transport: "stdio",
          platform: process.platform,
          node_version: process.version,
          entrypoint_exists: entrypointExists,
          locked_tools: lockedTools,
          message: entrypointExists
            ? `MCP stdio entrypoint found (${process.platform}, Node ${process.version}). ${lockedTools.length} locked tools available. Note: MCP connectivity is separate from model API keys.`
            : "MCP stdio entrypoint missing. Run npm run build before connecting a host."
        });
        return;
      }

      if (method === "PUT" && pathname.startsWith("/api/providers/")) {
        const principal = requirePrincipal(await resolvePrincipal(req));
        if (hasCustomResolver && principal.kind !== "local") {
          sendJson(res, 403, { error: "Provider configuration is restricted to the local workspace owner." });
          return;
        }
        const providerId = decodeURIComponent(pathname.slice("/api/providers/".length));
        const body = await readJsonBody(req);
        const updated = updateProviderConfig(store, dbPath, {
          provider_id: providerId,
          label: body.label !== undefined ? String(body.label) : undefined,
          base_url: body.base_url !== undefined ? String(body.base_url) : undefined,
          model: body.model !== undefined ? String(body.model) : undefined,
          enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
          api_key: typeof body.api_key === "string" ? body.api_key : undefined,
          clear_api_key: body.clear_api_key === true
        });
        sendJson(res, 200, { provider: updated });
        return;
      }

      if (method === "POST" && pathname.startsWith("/api/providers/") && pathname.endsWith("/test")) {
        requirePrincipal(await resolvePrincipal(req));
        const providerId = decodeURIComponent(
          pathname.slice("/api/providers/".length, -"/test".length)
        );
        const result = await testProviderConnection(store, dbPath, providerId);
        sendJson(res, 200, result);
        return;
      }

      if (method === "DELETE" && pathname.startsWith("/api/providers/") && pathname.endsWith("/key")) {
        const principal = requirePrincipal(await resolvePrincipal(req));
        if (hasCustomResolver && principal.kind !== "local") {
          sendJson(res, 403, { error: "Provider key removal is restricted to the local workspace owner." });
          return;
        }
        const providerId = decodeURIComponent(
          pathname.slice("/api/providers/".length, -"/key".length)
        );
        store.deleteProviderKey(providerId);
        sendJson(res, 200, { provider: getProviderView(store, providerId) });
        return;
      }

      // Trust Centre Evidence & Printable Vouch Report
      if (method === "GET" && pathname === "/api/evidence") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId) {
          sendJson(res, 400, { error: "scope_id is required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const evidence = store.exportEvidence(scopeId, {
          from: parsed.searchParams.get("from") || undefined,
          to: parsed.searchParams.get("to") || undefined,
          action: parsed.searchParams.get("action") || undefined
        });
        sendJson(res, 200, evidence);
        return;
      }

      if (method === "GET" && pathname === "/api/report") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId) {
          sendJson(res, 400, { error: "scope_id is required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const evidence = store.exportEvidence(scopeId, {
          from: parsed.searchParams.get("from") || undefined,
          to: parsed.searchParams.get("to") || undefined
        });
        sendHtml(res, renderPrintableReport(evidence));
        return;
      }

      // Single outbound chokepoint route: NO direct provider calls allowed here.
      if (method === "POST" && pathname === "/api/dispatch") {
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const prompt = String(body.prompt ?? "");
        const providerId = typeof body.destination_id === "string" ? body.destination_id.trim() : "";

        if (!scopeId || !prompt.trim()) {
          sendJson(res, 400, { error: "scope_id and prompt are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);

        let destId: string;
        let destName: string;
        let destType: DestinationType;
        if (providerId && ["sandbox", "ollama", "lmstudio", "vllm", "openai", "gemini", "anthropic"].includes(providerId)) {
          const pv = getProviderView(store, providerId);
          destId = pv.id;
          destName = pv.label;
          destType = pv.destination_type;
        } else {
          destType = body.destination_type === "cloud" ? "cloud" : "local";
          destId = providerId || (destType === "local" ? "sandbox" : "openai");
          destName = String(
            body.destination_name ?? (destType === "local" ? "Policy Sandbox (Local)" : "External Cloud AI")
          );
        }

        const jitDecision = body.jit_decision as JitDecision | undefined;
        const recallQuery = String(body.recall_query ?? "");
        const taskId = typeof body.task_id === "string" ? body.task_id.trim() : "";
        const attachedFileIds = Array.isArray(body.file_ids) ? body.file_ids.map(String) : [];
        const persistMessage = body.persist_message === true;

        const scopeMeta = store.listScopes().find(s => s.id === scopeId);
        const scopePolicies = store.getPolicies(scopeId);
        const effectivePolicy: PolicyMatrix = { ...defaultPolicy(destType), ...scopePolicies[destType] };
        for (const rule of scopePolicies.remembered) {
          // Bind remembered exceptions to BOTH destination_id and destination_type
          // so repointing a local runtime to a remote host never inherits a local exception.
          if (rule.destination_id === destId && rule.destination_type === destType) {
            if (destType === "cloud" && rule.category === "api_keys_secrets") continue;
            effectivePolicy[rule.category] = rule.action;
          }
        }

        const firstCloudUse =
          body.first_cloud_use === true ||
          (body.check_first_cloud === true && destType === "cloud" && store.isFirstCloudUse(scopeId, destId));

        const memories = recallQuery
          ? store.recall(scopeId, recallQuery, 5).map(m => ({ id: m.id, content: m.content }))
          : [];
        const inlineFiles = Array.isArray(body.files)
          ? (body.files as Array<{ name?: unknown; text?: unknown }>)
              .map(f => ({ name: String(f.name ?? "attachment.txt"), text: String(f.text ?? "") }))
              .filter(f => f.text.length > 0)
          : [];
        const storedFiles = attachedFileIds.length
          ? store
              .listProjectFiles(scopeId)
              .filter(f => f.status === "active" && attachedFileIds.includes(f.id))
              .map(f => ({ name: f.name, text: f.content }))
          : [];
        const packet = taskId ? store.resume(scopeId, taskId) : null;
        const checkpointContext = packet
          ? `Task ${packet.task_id} v${packet.version}: ${packet.goal}${packet.open_steps.length ? "\nOpen steps: " + packet.open_steps.join("; ") : ""}${packet.locked_decisions.length ? "\nLocked decisions: " + packet.locked_decisions.join("; ") : ""}`
          : undefined;

        const systemInstructions = scopeMeta?.instructions || undefined;
        const invokeProvider =
          options.invokeProvider ??
          ((destination, payload) =>
            invokeProviderAdapter(store, dbPath, destination, payload, systemInstructions));

        const result = await dispatchThroughPolicyEngine(
          {
            scopeId,
            projectName: scopeMeta?.name,
            prompt,
            files: [...storedFiles, ...inlineFiles],
            memories,
            checkpointContext,
            firstCloudUse,
            destination: { id: destId, name: destName, type: destType },
            policy: effectivePolicy
          },
          {
            invokeProvider,
            requestJit: jitDecision ? async () => jitDecision : undefined,
            appendAudit: event => {
              store.recordAuditEvent(event.scopeId, event.destination, event.jitTier, event.decision, {
                categories: event.detections.map(d => d.category),
                detection_count: event.detections.length
              });
            }
          }
        );

        if (
          result.status === "SENT" &&
          destType === "cloud" &&
          (jitDecision === "send_once" || jitDecision === "mask_and_send") &&
          store.isFirstCloudUse(scopeId, destId)
        ) {
          store.approveCloudDestination(scopeId, destId);
        }

        if (result.status === "SENT" && persistMessage) {
          // Persist the policy-checked outgoing text (not unredacted sensitive input)
          // so workspace history survives restarts safely.
          const userHistoryText =
            result.jitTier === "tier_2_auto_handled" || jitDecision === "mask_and_send"
              ? result.outgoing.split("\n\n[")[0]
              : prompt;
          if (scanText(userHistoryText).allowed) {
            store.appendMessage(scopeId, "user", destId, result.jitTier, userHistoryText);
          }
          const replyStr = String(result.response ?? "");
          if (replyStr && scanText(replyStr).allowed) {
            store.appendMessage(scopeId, "assistant", destId, result.jitTier, replyStr);
          }
        }

        const httpStatus = result.status === "BLOCKED" ? 403 : 200;
        sendJson(res, httpStatus, result);
        return;
      }

      sendJson(res, 404, { error: "Not found." });
    } catch (error) {
      sendJson(res, errorStatus(error), {
        error: error instanceof Error ? error.message : "Request failed."
      });
    }
  });

  return {
    server,
    host,
    port,
    listen(): Promise<{ host: string; port: number; url: string }> {
      return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => {
          const address = server.address();
          const actualPort = typeof address === "object" && address ? address.port : port;
          resolve({ host, port: actualPort, url: `http://${host}:${actualPort}` });
        });
      });
    },
    close(): Promise<void> {
      return new Promise((resolve, reject) => {
        server.close(err => (err ? reject(err) : resolve()));
      });
    }
  };
}
