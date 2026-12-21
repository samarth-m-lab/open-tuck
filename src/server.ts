import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { URL } from "node:url";
import {
  defaultPolicy,
  dispatchThroughPolicyEngine,
  scanText,
  type DestinationType,
  type JitDecision
} from "./policy.js";
import { ConflictError, Store } from "./store.js";
import { renderWorkspaceHtml } from "./ui.js";
import {
  assertScopeAccess,
  createLocalPrincipal,
  requirePrincipal,
  AuthenticationRequiredError,
  ScopeAccessDeniedError,
  type Principal
} from "./authz.js";

export type OpenTuckServerOptions = {
  store: Store;
  host?: string;
  port?: number;
  /** Trusted identity resolver. Remote implementations must derive this from verified credentials. */
  resolvePrincipal?: (req: IncomingMessage) => Principal | null | Promise<Principal | null>;
  invokeProvider?: (
    destination: { id: string; name: string; type: DestinationType },
    payload: string
  ) => Promise<string>;
};

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const MAX_BODY_BYTES = 256 * 1024;

function assertLoopbackHost(host: string) {
  if (!LOOPBACK_HOSTS.has(host)) {
    throw new Error(
      `Refusing to bind Open Tuck UI to non-loopback host "${host}". Use 127.0.0.1 for local-first safety.`
    );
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
    "cache-control": "no-store"
  });
  res.end(html);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error("Request body too large.");
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function defaultLocalEchoProvider(
  destination: { id: string; name: string; type: DestinationType },
  payload: string
): Promise<string> {
  const preview = payload.length > 220 ? payload.slice(0, 220) + "…" : payload;
  if (destination.type === "local") {
    return Promise.resolve(
      `Handled safely on your laptop (${destination.name}). Received ${payload.length} characters. Preview: "${preview}"`
    );
  }
  return Promise.resolve(
    `Simulated ${destination.name} reply (no external API key configured). Open Tuck sent ${payload.length} policy-checked characters. Preview: "${preview}"`
  );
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
  const invokeProvider = options.invokeProvider ?? defaultLocalEchoProvider;
  // The default identity is trusted only because this server cannot bind beyond loopback.
  const localPrincipal = createLocalPrincipal(store.listScopes().map(scope => scope.id));
  const resolvePrincipal = options.resolvePrincipal ?? (() => localPrincipal);

  const server = createServer(async (req, res) => {
    const method = req.method ?? "GET";
    const parsed = new URL(req.url ?? "/", `http://${host}:${port}`);
    const pathname = parsed.pathname;

    try {
      // Serve calm beginner-friendly 2-pane UI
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

      if (method === "GET" && pathname === "/api/scopes") {
        const principal = requirePrincipal(await resolvePrincipal(req));
        const allowed = new Set(principal.scopeIds);
        sendJson(res, 200, { scopes: store.listScopes().filter(scope => allowed.has(scope.id)) });
        return;
      }

      if (method === "GET" && pathname === "/api/memories") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        const query = parsed.searchParams.get("query") ?? "";
        const limit = Number(parsed.searchParams.get("limit") ?? "20");
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        const memories = store.recall(scopeId, query, Number.isFinite(limit) ? limit : 20);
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
        const scan = scanText(title + "\n" + content);
        if (!scan.allowed) {
          store.recordAuditEvent(scopeId, "ui", "tier_3_focused_gate", "save_blocked", {
            decision: "blocked"
          });
          sendJson(res, 400, { error: scan.reason, blocked: true });
          return;
        }
        const saved = store.save(scopeId, title, content, source);
        sendJson(res, 201, saved);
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
          locked_decisions: Array.isArray(body.locked_decisions) ? body.locked_decisions.map(String) : [],
          last_completed: String(body.last_completed ?? ""),
          open_steps: Array.isArray(body.open_steps) ? body.open_steps.map(String) : [],
          artifacts: Array.isArray(body.artifacts) ? body.artifacts.map(String) : [],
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

      if (method === "GET" && pathname === "/api/evidence") {
        const scopeId = parsed.searchParams.get("scope_id") ?? "";
        if (!scopeId) {
          sendJson(res, 400, { error: "scope_id is required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);
        sendJson(res, 200, store.exportEvidence(scopeId));
        return;
      }

      // Single outbound chokepoint route — NO direct provider calls allowed here.
      if (method === "POST" && pathname === "/api/dispatch") {
        const body = await readJsonBody(req);
        const scopeId = String(body.scope_id ?? "").trim();
        const prompt = String(body.prompt ?? "");
        const destType: DestinationType = body.destination_type === "cloud" ? "cloud" : "local";
        const destId = String(body.destination_id ?? (destType === "local" ? "ollama-local" : "claude-cloud"));
        const destName = String(body.destination_name ?? (destType === "local" ? "Laptop AI (Ollama)" : "Claude (Online)"));
        const jitDecision = body.jit_decision as JitDecision | undefined;
        const firstCloudUse = body.first_cloud_use === true;
        const recallQuery = String(body.recall_query ?? "");
        const taskId = typeof body.task_id === "string" ? body.task_id.trim() : "";

        if (!scopeId || !prompt.trim()) {
          sendJson(res, 400, { error: "scope_id and prompt are required." });
          return;
        }
        assertScopeAccess(await resolvePrincipal(req), scopeId);

        const memories = recallQuery
          ? store.recall(scopeId, recallQuery, 5).map(m => ({ id: m.id, content: m.content }))
          : [];
        const packet = taskId ? store.resume(scopeId, taskId) : null;
        const checkpointContext = packet
          ? `Task ${packet.task_id} v${packet.version}: ${packet.goal}`
          : undefined;

        const result = await dispatchThroughPolicyEngine(
          {
            scopeId,
            prompt,
            memories,
            checkpointContext,
            firstCloudUse,
            destination: { id: destId, name: destName, type: destType },
            policy: defaultPolicy(destType)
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
