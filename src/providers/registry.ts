import { URL } from "node:url";
import type { DestinationType } from "../policy.js";
import type { Store } from "../store.js";
import { decryptLocalSecret, encryptLocalSecret, maskSecretHint } from "./secrets.js";

export type ProviderId =
  | "sandbox"
  | "ollama"
  | "lmstudio"
  | "vllm"
  | "openai"
  | "gemini"
  | "anthropic";

export type ConnectionClass = "sandbox" | "local_runtime" | "self_hosted_remote" | "cloud_api";

export type PrivacyPassport = {
  training_policy: string;
  retention_policy: string;
  data_residency: string;
  verification_status: "Not verified" | "Local policy dry-run";
  official_docs_url: string | null;
  note: string;
};

export type ProviderView = {
  id: ProviderId;
  label: string;
  description: string;
  connection_class: ConnectionClass;
  destination_type: DestinationType;
  base_url: string;
  model: string;
  requires_api_key: boolean;
  configured: boolean;
  key_source: "none" | "env" | "local_encrypted";
  key_hint: string | null;
  enabled: boolean;
  offline_verified: boolean;
  privacy_passport: PrivacyPassport;
  updated_at: string | null;
};

export type ProviderTestResult = {
  provider_id: ProviderId;
  reachable: boolean;
  configured: boolean;
  latency_ms: number;
  status: "connected" | "not_configured" | "unreachable" | "error" | "sandbox";
  message: string;
  models?: string[];
};

type ProviderDefinition = {
  id: ProviderId;
  label: string;
  description: string;
  defaultBaseUrl: string;
  defaultModel: string;
  requiresApiKey: boolean;
  envKeys: string[];
  officialDocsUrl: string | null;
  isLocalDefault: boolean;
};

const PROVIDER_DEFS: ProviderDefinition[] = [
  {
    id: "sandbox",
    label: "Policy Sandbox (Offline Dry-Run)",
    description: "Built-in local simulator with zero external calls. Tests memory, checkpoints, policy gates and audit logs without needing an API key or model runtime.",
    defaultBaseUrl: "internal://sandbox",
    defaultModel: "dry-run",
    requiresApiKey: false,
    envKeys: [],
    officialDocsUrl: null,
    isLocalDefault: true
  },
  {
    id: "ollama",
    label: "Ollama",
    description: "Local or self-hosted Ollama server using the native /api/chat endpoint.",
    defaultBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434",
    defaultModel: process.env.OLLAMA_MODEL ?? "llama3.2",
    requiresApiKey: false,
    envKeys: [],
    officialDocsUrl: "https://github.com/ollama/ollama/blob/main/docs/api.md",
    isLocalDefault: true
  },
  {
    id: "lmstudio",
    label: "LM Studio",
    description: "Local or self-hosted LM Studio OpenAI-compatible server.",
    defaultBaseUrl: process.env.LMSTUDIO_BASE_URL ?? "http://127.0.0.1:1234/v1",
    defaultModel: process.env.LMSTUDIO_MODEL ?? "local-model",
    requiresApiKey: false,
    envKeys: ["LMSTUDIO_API_KEY"],
    officialDocsUrl: "https://lmstudio.ai/docs/app/api",
    isLocalDefault: true
  },
  {
    id: "vllm",
    label: "vLLM",
    description: "Self-hosted vLLM OpenAI-compatible inference server.",
    defaultBaseUrl: process.env.VLLM_BASE_URL ?? "http://127.0.0.1:8000/v1",
    defaultModel: process.env.VLLM_MODEL ?? "default",
    requiresApiKey: false,
    envKeys: ["VLLM_API_KEY"],
    officialDocsUrl: "https://docs.vllm.ai/en/latest/serving/openai_compatible_server.html",
    isLocalDefault: true
  },
  {
    id: "openai",
    label: "OpenAI / ChatGPT API",
    description: "Official OpenAI API. Separate from a consumer ChatGPT subscription.",
    defaultBaseUrl: "https://api.openai.com/v1",
    defaultModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    requiresApiKey: true,
    envKeys: ["OPENAI_API_KEY"],
    officialDocsUrl: "https://platform.openai.com/docs/api-reference",
    isLocalDefault: false
  },
  {
    id: "gemini",
    label: "Google Gemini API",
    description: "Official Google Gemini API (AI Studio). Separate from consumer Gemini web chat.",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: process.env.GEMINI_MODEL ?? "gemini-3.6-flash",
    requiresApiKey: true,
    envKeys: ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
    officialDocsUrl: "https://ai.google.dev/gemini-api/docs",
    isLocalDefault: false
  },
  {
    id: "anthropic",
    label: "Anthropic Claude API",
    description: "Official Anthropic Messages API. Separate from consumer Claude web/Desktop subscriptions.",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    defaultModel: process.env.ANTHROPIC_MODEL ?? "claude-3-5-sonnet-latest",
    requiresApiKey: true,
    envKeys: ["ANTHROPIC_API_KEY"],
    officialDocsUrl: "https://docs.anthropic.com/en/api/messages",
    isLocalDefault: false
  }
];

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

function isLoopbackUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return LOOPBACK_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

function resolveEnvKey(def: ProviderDefinition): string | null {
  for (const name of def.envKeys) {
    const val = process.env[name]?.trim();
    if (val) return val;
  }
  return null;
}

function resolveDef(providerId: string): ProviderDefinition {
  const def = PROVIDER_DEFS.find(d => d.id === providerId);
  if (!def) {
    throw new Error(`Unsupported provider: ${providerId}`);
  }
  return def;
}

function classifyConnection(def: ProviderDefinition, baseUrl: string): { connection_class: ConnectionClass; destination_type: DestinationType } {
  if (def.id === "sandbox") {
    return { connection_class: "sandbox", destination_type: "local" };
  }
  if (!def.isLocalDefault) {
    return { connection_class: "cloud_api", destination_type: "cloud" };
  }
  if (isLoopbackUrl(baseUrl)) {
    return { connection_class: "local_runtime", destination_type: "local" };
  }
  // A user-configured Ollama/LM Studio/vLLM URL on a non-loopback host leaves the device.
  return { connection_class: "self_hosted_remote", destination_type: "cloud" };
}

function buildPassport(def: ProviderDefinition, connectionClass: ConnectionClass): PrivacyPassport {
  if (def.id === "sandbox") {
    return {
      training_policy: "No external provider called",
      retention_policy: "In-memory echo only; not persisted unless you save a note",
      data_residency: "This device only",
      verification_status: "Local policy dry-run",
      official_docs_url: null,
      note: "Built-in dry-run mode verifies Open Tuck's policy engine and redaction without sending data anywhere."
    };
  }
  if (connectionClass === "local_runtime") {
    return {
      training_policy: "Not verified (depends on runtime configuration)",
      retention_policy: "Not verified (depends on runtime logs)",
      data_residency: "Loopback URL configured (offline independence not automatically verified)",
      verification_status: "Not verified",
      official_docs_url: def.officialDocsUrl,
      note: "Open Tuck still runs policy checks before dispatching to local runtimes."
    };
  }
  if (connectionClass === "self_hosted_remote") {
    return {
      training_policy: "Not verified (depends on your server)",
      retention_policy: "Not verified (depends on your server)",
      data_residency: "Remote non-loopback endpoint (data leaves this device)",
      verification_status: "Not verified",
      official_docs_url: def.officialDocsUrl,
      note: "Treated as external destination by Tuck Shield because the endpoint host is not loopback."
    };
  }
  return {
    training_policy: "Not verified: check your provider account and API terms",
    retention_policy: "Not verified: check abuse-monitoring / ZDR eligibility",
    data_residency: "External cloud API (data leaves this device)",
    verification_status: "Not verified",
    official_docs_url: def.officialDocsUrl,
    note: "Consumer subscriptions do not automatically cover API billing or data terms."
  };
}

const BLOCKED_METADATA_HOSTS = new Set([
  "169.254.169.254",
  "metadata.google.internal",
  "metadata.goog",
  "100.100.100.200",
  "fd00:ec2::254"
]);

export function assertSafeProviderBaseUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Base URL must be a valid http:// or https:// URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Base URL must use http:// or https://.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Base URL must not include embedded credentials.");
  }
  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_METADATA_HOSTS.has(host) || host.startsWith("169.254.")) {
    throw new Error("Base URL points to a blocked link-local or cloud metadata host.");
  }
  return parsed;
}

export function listProviders(store: Store): ProviderView[] {
  const savedRows = new Map(store.getProviderConfigs().map(r => [r.provider_id, r]));
  return PROVIDER_DEFS.map(def => {
    const saved = savedRows.get(def.id);
    const baseUrl = normalizeBaseUrl(saved?.base_url || def.defaultBaseUrl);
    const model = saved?.model || def.defaultModel;
    const envKey = resolveEnvKey(def);
    const hasLocalKey = Boolean(saved?.api_key_enc);
    const keySource: ProviderView["key_source"] = envKey ? "env" : hasLocalKey ? "local_encrypted" : "none";
    const keyHint = envKey ? maskSecretHint(envKey) : saved?.key_hint ?? null;
    const configured = def.id === "sandbox" || !def.requiresApiKey || keySource !== "none";
    const { connection_class, destination_type } = classifyConnection(def, baseUrl);
    const enabled = def.id === "sandbox" ? true : saved ? saved.enabled === 1 : configured;
    return {
      id: def.id,
      label: saved?.label || def.label,
      description: def.description,
      connection_class,
      destination_type,
      base_url: baseUrl,
      model,
      requires_api_key: def.requiresApiKey,
      configured,
      key_source: keySource,
      key_hint: keyHint,
      enabled,
      offline_verified: false,
      privacy_passport: buildPassport(def, connection_class),
      updated_at: saved?.updated_at ?? null
    };
  });
}

export function getProviderView(store: Store, providerId: string): ProviderView {
  const found = listProviders(store).find(p => p.id === providerId);
  if (!found) throw new Error(`Unsupported provider: ${providerId}`);
  return found;
}

export function updateProviderConfig(
  store: Store,
  dbPath: string,
  input: {
    provider_id: string;
    label?: string;
    base_url?: string;
    model?: string;
    enabled?: boolean;
    api_key?: string;
    clear_api_key?: boolean;
  }
): ProviderView {
  const def = resolveDef(input.provider_id);
  const existing = store.getProviderConfigs().find(r => r.provider_id === def.id);
  const baseUrl = normalizeBaseUrl(input.base_url ?? existing?.base_url ?? def.defaultBaseUrl);
  if (def.id !== "sandbox") {
    assertSafeProviderBaseUrl(baseUrl);
  }
  let apiKeyEnc: string | null | undefined = undefined;
  let keyHint: string | null | undefined = undefined;
  if (input.clear_api_key) {
    apiKeyEnc = null;
    keyHint = null;
  } else if (typeof input.api_key === "string" && input.api_key.trim().length > 0) {
    const rawKey = input.api_key.trim();
    apiKeyEnc = encryptLocalSecret(dbPath, rawKey);
    keyHint = maskSecretHint(rawKey);
  }
  store.saveProviderConfig({
    provider_id: def.id,
    label: (input.label ?? existing?.label ?? def.label).trim().slice(0, 80) || def.label,
    base_url: baseUrl,
    model: (input.model ?? existing?.model ?? def.defaultModel).trim().slice(0, 120) || def.defaultModel,
    enabled: input.enabled ?? (existing ? existing.enabled === 1 : true),
    api_key_enc: apiKeyEnc,
    key_hint: keyHint
  });
  return getProviderView(store, def.id);
}

function resolveApiKey(store: Store, dbPath: string, def: ProviderDefinition): string | null {
  const env = resolveEnvKey(def);
  if (env) return env;
  const saved = store.getProviderConfigs().find(r => r.provider_id === def.id);
  if (saved?.api_key_enc) {
    return decryptLocalSecret(dbPath, saved.api_key_enc);
  }
  return null;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 15_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function testProviderConnection(
  store: Store,
  dbPath: string,
  providerId: string
): Promise<ProviderTestResult> {
  const def = resolveDef(providerId);
  const view = getProviderView(store, providerId);
  const started = Date.now();

  if (def.id === "sandbox") {
    return {
      provider_id: "sandbox",
      reachable: true,
      configured: true,
      latency_ms: 0,
      status: "sandbox",
      message: "Policy Sandbox is ready locally (dry-run only; no external model call)."
    };
  }

  const apiKey = resolveApiKey(store, dbPath, def);
  if (def.requiresApiKey && !apiKey) {
    return {
      provider_id: def.id,
      reachable: false,
      configured: false,
      latency_ms: Date.now() - started,
      status: "not_configured",
      message: `No API key configured. Set ${def.envKeys.join(" or ")} or save a key locally.`
    };
  }

  try {
    let res: Response;
    if (def.id === "ollama") {
      res = await fetchWithTimeout(`${view.base_url}/api/tags`, { method: "GET" }, 5000);
      if (!res.ok) {
        return {
          provider_id: def.id,
          reachable: false,
          configured: true,
          latency_ms: Date.now() - started,
          status: "error",
          message: `Ollama responded with HTTP ${res.status}.`
        };
      }
      const data = (await res.json()) as { models?: Array<{ name?: string }> };
      const models = (data.models ?? []).map(m => m.name ?? "").filter(Boolean);
      return {
        provider_id: def.id,
        reachable: true,
        configured: true,
        latency_ms: Date.now() - started,
        status: "connected",
        message: models.length
          ? `Connected to Ollama (${models.length} model${models.length === 1 ? "" : "s"} found).`
          : "Connected to Ollama (no models pulled yet).",
        models
      };
    }

    if (def.id === "gemini") {
      res = await fetchWithTimeout(
        `${view.base_url}/models`,
        {
          method: "GET",
          headers: { "x-goog-api-key": apiKey! }
        },
        8000
      );
      if (!res.ok) {
        return {
          provider_id: def.id,
          reachable: false,
          configured: true,
          latency_ms: Date.now() - started,
          status: "error",
          message: `Gemini API responded with HTTP ${res.status}. Check API key and network access.`
        };
      }
      const data = (await res.json()) as { models?: Array<{ name?: string }> };
      const models = (data.models ?? [])
        .map(m => (m.name ?? "").replace(/^models\//, ""))
        .filter(Boolean)
        .slice(0, 20);
      return {
        provider_id: def.id,
        reachable: true,
        configured: true,
        latency_ms: Date.now() - started,
        status: "connected",
        message: `Connected to Google Gemini API (${models.length} models listed).`,
        models
      };
    }

    if (def.id === "anthropic") {
      res = await fetchWithTimeout(
        `${view.base_url}/models`,
        {
          method: "GET",
          headers: {
            "x-api-key": apiKey!,
            "anthropic-version": "2023-06-01"
          }
        },
        8000
      );
      if (!res.ok) {
        return {
          provider_id: def.id,
          reachable: false,
          configured: true,
          latency_ms: Date.now() - started,
          status: "error",
          message: `Anthropic API responded with HTTP ${res.status}. Check API key and network access.`
        };
      }
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      const models = (data.data ?? []).map(m => m.id ?? "").filter(Boolean).slice(0, 20);
      return {
        provider_id: def.id,
        reachable: true,
        configured: true,
        latency_ms: Date.now() - started,
        status: "connected",
        message: `Connected to Anthropic API (${models.length} models listed).`,
        models
      };
    }

    // OpenAI / LM Studio / vLLM: OpenAI-compatible GET /models
    const headers: Record<string, string> = {};
    if (apiKey) headers.authorization = `Bearer ${apiKey}`;
    res = await fetchWithTimeout(`${view.base_url}/models`, { method: "GET", headers }, 6000);
    if (!res.ok) {
      return {
        provider_id: def.id,
        reachable: false,
        configured: true,
        latency_ms: Date.now() - started,
        status: "error",
        message: `${view.label} responded with HTTP ${res.status}.`
      };
    }
    const data = (await res.json()) as { data?: Array<{ id?: string }> };
    const models = (data.data ?? []).map(m => m.id ?? "").filter(Boolean).slice(0, 20);
    return {
      provider_id: def.id,
      reachable: true,
      configured: true,
      latency_ms: Date.now() - started,
      status: "connected",
      message: `Connected to ${view.label} (${models.length} model${models.length === 1 ? "" : "s"} listed).`,
      models
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Connection failed";
    return {
      provider_id: def.id,
      reachable: false,
      configured: true,
      latency_ms: Date.now() - started,
      status: "unreachable",
      message: `${view.label} is unreachable at ${view.base_url} (${msg}).`
    };
  }
}

/**
 * Provider execution adapter.
 *
 * Architectural invariant: this function must ONLY be passed into
 * `dispatchThroughPolicyEngine` as `deps.invokeProvider`. Never call it
 * directly from HTTP routes, UI code, or MCP tool handlers.
 */
export async function invokeProviderAdapter(
  store: Store,
  dbPath: string,
  destination: { id: string; name: string; type: DestinationType },
  payload: string,
  systemInstructions?: string
): Promise<string> {
  const def = resolveDef(destination.id);
  const view = getProviderView(store, def.id);

  if (def.id === "sandbox") {
    const preview = payload.length > 260 ? payload.slice(0, 260) + "…" : payload;
    return `Policy Sandbox (no external model called). Verified ${payload.length} characters passed Tuck Shield cleanly.\n\nPreview sent to adapter:\n"${preview}"`;
  }

  const apiKey = resolveApiKey(store, dbPath, def);
  if (def.requiresApiKey && !apiKey) {
    throw new Error(`${view.label} has no API key configured. Open Providers & MCP to add one or switch to Ollama / Sandbox.`);
  }

  if (def.id === "ollama") {
    const messages = [];
    if (systemInstructions?.trim()) messages.push({ role: "system", content: systemInstructions.trim() });
    messages.push({ role: "user", content: payload });
    const res = await fetchWithTimeout(`${view.base_url}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: view.model, messages, stream: false })
    }, 60_000);
    if (!res.ok) {
      throw new Error(`Ollama returned HTTP ${res.status}. Verify model "${view.model}" is available.`);
    }
    const data = (await res.json()) as { message?: { content?: string }; response?: string };
    return data.message?.content ?? data.response ?? "(Empty response from Ollama.)";
  }

  if (def.id === "gemini") {
    const body: Record<string, unknown> = {
      contents: [{ role: "user", parts: [{ text: payload }] }]
    };
    if (systemInstructions?.trim()) {
      body.systemInstruction = { parts: [{ text: systemInstructions.trim() }] };
    }
    const url = `${view.base_url}/models/${encodeURIComponent(view.model)}:generateContent`;
    const res = await fetchWithTimeout(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey!
      },
      body: JSON.stringify(body)
    }, 60_000);
    if (!res.ok) {
      throw new Error(`Gemini API returned HTTP ${res.status}. Check model "${view.model}" and API key.`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return (
      data.candidates?.[0]?.content?.parts
        ?.map(p => p.text ?? "")
        .join("")
        .trim() || "(Empty response from Gemini.)"
    );
  }

  if (def.id === "anthropic") {
    const body: Record<string, unknown> = {
      model: view.model,
      max_tokens: 1024,
      messages: [{ role: "user", content: payload }]
    };
    if (systemInstructions?.trim()) body.system = systemInstructions.trim();
    const res = await fetchWithTimeout(`${view.base_url}/messages`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey!,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify(body)
    }, 60_000);
    if (!res.ok) {
      throw new Error(`Anthropic API returned HTTP ${res.status}. Check model "${view.model}" and API key.`);
    }
    const data = (await res.json()) as { content?: Array<{ type?: string; text?: string }> };
    return (
      data.content
        ?.filter(c => c.type === "text")
        .map(c => c.text ?? "")
        .join("\n")
        .trim() || "(Empty response from Anthropic.)"
    );
  }

  // OpenAI / LM Studio / vLLM: OpenAI-compatible POST /chat/completions
  const messages = [];
  if (systemInstructions?.trim()) messages.push({ role: "system", content: systemInstructions.trim() });
  messages.push({ role: "user", content: payload });
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (apiKey) headers.authorization = `Bearer ${apiKey}`;
  const res = await fetchWithTimeout(`${view.base_url}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({ model: view.model, messages })
  }, 60_000);
  if (!res.ok) {
    throw new Error(`${view.label} returned HTTP ${res.status}. Check model "${view.model}" and endpoint.`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? `(Empty response from ${view.label}.)`;
}

export type McpClientGuide = {
  id: string;
  name: string;
  integration_class: "MCP stdio client" | "MCP Remote (planned)";
  transport: "stdio";
  verification_status: string;
  status: string;
  config_path_hint: string;
  platform_paths: {
    macos: string;
    windows: string;
    linux: string;
  };
  troubleshooting: string;
  config_json: string;
  note: string;
};

export function buildMcpClientConfigs(opts: {
  dbPath: string;
  scopes: string[];
  commandPath: string;
}): McpClientGuide[] {
  const envBlock = {
    OPENTUCK_DB: opts.dbPath,
    OPENTUCK_SCOPES: opts.scopes.join(",")
  };
  const mcpServersEntry = {
    opentuck: {
      command: "node",
      args: [opts.commandPath],
      env: envBlock
    }
  };
  const pretty = JSON.stringify({ mcpServers: mcpServersEntry }, null, 2);

  return [
    {
      id: "claude-desktop",
      name: "Claude Desktop",
      integration_class: "MCP stdio client",
      transport: "stdio",
      verification_status: "Automated stdio test passed; manual desktop host check pending",
      status: "Local stdio configured (separate from Claude API keys)",
      config_path_hint: "claude_desktop_config.json",
      platform_paths: {
        macos: "~/Library/Application Support/Claude/claude_desktop_config.json",
        windows: "%APPDATA%\\Claude\\claude_desktop_config.json",
        linux: "~/.config/Claude/claude_desktop_config.json (if supported by build)"
      },
      troubleshooting: "Fully quit and reopen Claude Desktop after saving. Confirm node is on PATH and check MCP logs if tools do not appear.",
      config_json: pretty,
      note: "Claude Desktop reads only scopes listed in OPENTUCK_SCOPES. Destructive deletion stays dashboard-only."
    },
    {
      id: "cursor",
      name: "Cursor",
      integration_class: "MCP stdio client",
      transport: "stdio",
      verification_status: "Automated stdio test passed; manual desktop host check pending",
      status: "Local stdio configured (separate from model API keys)",
      config_path_hint: ".cursor/mcp.json",
      platform_paths: {
        macos: "~/.cursor/mcp.json (or project .cursor/mcp.json)",
        windows: "%USERPROFILE%\\.cursor\\mcp.json (or project .cursor\\mcp.json)",
        linux: "~/.cursor/mcp.json (or project .cursor/mcp.json)"
      },
      troubleshooting: "Restart Cursor or click Refresh in MCP settings after editing. Verify the absolute path to dist/index.js has no typos.",
      config_json: pretty,
      note: "All saves and checkpoints pass Tuck Shield secret scanning before storage."
    },
    {
      id: "antigravity",
      name: "Antigravity",
      integration_class: "MCP stdio client",
      transport: "stdio",
      verification_status: "Automated stdio test passed; manual desktop host check pending",
      status: "Local stdio configured (remote Streamable HTTP not in v0.1)",
      config_path_hint: "mcp_config.json",
      platform_paths: {
        macos: "~/.gemini/config/mcp_config.json (App: Plugins > Installed > MCP Servers)",
        windows: "%USERPROFILE%\\.gemini\\config\\mcp_config.json (App: Plugins > Installed > MCP Servers)",
        linux: "~/.gemini/config/mcp_config.json (CLI: /mcp)"
      },
      troubleshooting: "Ensure Node.js 20.19+ is installed, escape Windows backslashes in JSON, and reload the MCP host after updating config.",
      config_json: pretty,
      note: "Uses Open Tuck's 6 locked tuck_* tools over stdio. Does not proxy logins or inspect unconnected prompts."
    },
    {
      id: "generic-mcp",
      name: "Other MCP-compatible clients",
      integration_class: "MCP stdio client",
      transport: "stdio",
      verification_status: "Automated stdio protocol suite passed (compatibility varies by host)",
      status: "Local stdio ready",
      config_path_hint: "Client MCP JSON config",
      platform_paths: {
        macos: "See host documentation for stdio MCP JSON location",
        windows: "See host documentation for stdio MCP JSON location",
        linux: "See host documentation for stdio MCP JSON location"
      },
      troubleshooting: "Confirm the host supports local stdio MCP transport (remote-only MCP hosts are not supported in v0.1).",
      config_json: pretty,
      note: "Any host speaking MCP over stdio can connect to the six locked tools: tuck_list_scopes, tuck_recall, tuck_save, tuck_checkpoint, tuck_resume, tuck_flag_status."
    }
  ];
}
