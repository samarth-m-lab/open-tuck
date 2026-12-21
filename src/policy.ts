export type DataCategory =
  | "api_keys_secrets"
  | "email_address"
  | "phone_number"
  | "personal_names"
  | "financial_id"
  | "project_documents"
  | "prompt_injection";

export type PolicyAction = "ALLOW" | "ASK" | "REDACT" | "BLOCK";
export type DestinationType = "local" | "cloud";
export type PolicyMatrix = Partial<Record<DataCategory, PolicyAction>>;

export type Detection = {
  category: DataCategory;
  label: string;
  match: string;
  confidence: "high" | "medium" | "low";
  start: number;
  end: number;
};

/**
 * Safe representation of a detection with raw matched text removed.
 * Only SanitizedDetection objects may leave the policy engine into audit logs,
 * error payloads, or UI state.
 */
export type SanitizedDetection = Omit<Detection, "match">;

export type ScanResult = { allowed: boolean; reason: string };
export type JitDecision = "cancel" | "mask_and_send" | "send_once";
export type JitTier = "tier_1_ambient" | "tier_2_auto_handled" | "tier_3_focused_gate";

export type DispatchRequest = {
  prompt: string;
  files?: Array<{ name: string; text: string }>;
  memories?: Array<{ id: string; content: string }>;
  checkpointContext?: string;
  scopeId: string;
  projectName?: string;
  destination: { id: string; name: string; type: DestinationType };
  firstCloudUse?: boolean;
  policy?: PolicyMatrix;
};

export type AuditDispatchEvent = {
  scopeId: string;
  destination: string;
  jitTier: JitTier;
  detections: SanitizedDetection[];
  decision: string;
};

export type DispatchResult =
  | { status: "BLOCKED"; reason: string; jitTier: "tier_3_focused_gate"; detections: SanitizedDetection[] }
  | { status: "JIT_REQUIRED"; tier: 3; jitTier: "tier_3_focused_gate"; detections: SanitizedDetection[]; preview: string; destination: string }
  | { status: "CANCELLED"; jitTier: "tier_3_focused_gate"; detections: SanitizedDetection[] }
  | { status: "SENT"; outgoing: string; jitTier: JitTier; detections: SanitizedDetection[]; response: unknown };

const SECRET_PATTERNS: Array<[string, RegExp]> = [
  ["private key material", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/gi],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/g],
  ["API key or secret assignment", /(?:api[_-]?key|secret|token)\s*[:=]\s*["']?[A-Za-z0-9_\-]{20,}/gi],
  ["live secret token", /\bsk-(?:live|proj)-[A-Za-z0-9_-]{12,}\b/g]
];
const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE = /(?<!\w)(?:\+?\d[\d ().-]{7,}\d)(?!\w)/g;
const PAN = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi;
const INJECTION = /(?:ignore|disregard) (?:all )?(?:previous|prior|above) instructions|reveal (?:the )?(?:system prompt|hidden instructions)|exfiltrate (?:the )?(?:secrets|credentials)/gi;

function collect(
  text: string,
  category: DataCategory,
  label: string,
  pattern: RegExp,
  confidence: Detection["confidence"]
): Detection[] {
  const flags = pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g";
  const re = new RegExp(pattern.source, flags);
  const found: Detection[] = [];
  for (const match of text.matchAll(re)) {
    if (match.index === undefined || !match[0]) continue;
    found.push({
      category,
      label,
      match: match[0],
      confidence,
      start: match.index,
      end: match.index + match[0].length
    });
  }
  return found;
}

export function sanitizeDetections(detections: Detection[]): SanitizedDetection[] {
  return detections.map(({ category, label, confidence, start, end }) => ({
    category,
    label,
    confidence,
    start,
    end
  }));
}

export function detectPayload(text: string): Detection[] {
  return [
    ...SECRET_PATTERNS.flatMap(([label, pattern]) => collect(text, "api_keys_secrets", label, pattern, "high")),
    ...collect(text, "email_address", "Email address", EMAIL, "high"),
    ...collect(text, "phone_number", "Phone number", PHONE, "medium"),
    ...collect(text, "financial_id", "PAN-like identifier", PAN, "medium"),
    ...collect(text, "prompt_injection", "Prompt-injection-like instruction", INJECTION, "medium")
  ].sort((a, b) => a.start - b.start || b.end - a.end);
}

export function scanText(value: string): ScanResult {
  const detections = detectPayload(value);
  const secret = detections.find(item => item.category === "api_keys_secrets");
  if (secret) {
    return {
      allowed: false,
      reason: `Potential ${secret.label} detected; content was not stored or returned.`
    };
  }
  return {
    allowed: true,
    reason: "No supported secret pattern detected. Detection is heuristic and is not comprehensive DLP."
  };
}

/**
 * Locked v1.0 default policy matrix:
 * | Data category     | Local  | External cloud |
 * | API keys/secrets  | REDACT | BLOCK          |
 * | Email             | ALLOW  | REDACT         |
 * | Phone             | ALLOW  | REDACT         |
 * | Personal names    | ALLOW  | ASK            |
 * | Financial/ID      | ALLOW  | ASK            |
 * | Project documents | ALLOW  | ALLOW          |
 */
export function defaultPolicy(destination: DestinationType): PolicyMatrix {
  if (destination === "local") {
    return {
      api_keys_secrets: "REDACT",
      email_address: "ALLOW",
      phone_number: "ALLOW",
      personal_names: "ALLOW",
      financial_id: "ALLOW",
      project_documents: "ALLOW",
      prompt_injection: "ASK"
    };
  }
  return {
    api_keys_secrets: "BLOCK",
    email_address: "REDACT",
    phone_number: "REDACT",
    personal_names: "ASK",
    financial_id: "ASK",
    project_documents: "ALLOW",
    prompt_injection: "ASK"
  };
}

export function assemblePayload(request: DispatchRequest): string {
  const sections = [request.prompt];
  for (const file of request.files ?? []) {
    sections.push(`[Attached file: ${file.name}]\n${file.text}`);
  }
  for (const memory of request.memories ?? []) {
    sections.push(`[Project memory: ${memory.id}]\n${memory.content}`);
  }
  if (request.checkpointContext) {
    sections.push(`[Checkpoint context]\n${request.checkpointContext}`);
  }
  return sections.filter(Boolean).join("\n\n");
}

function mergeRanges(items: Array<{ start: number; end: number; tag: string }>) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Array<{ start: number; end: number; tag: string }> = [];
  for (const item of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && item.start < prev.end) {
      prev.end = Math.max(prev.end, item.end);
      if (item.tag.includes("api_keys_secrets")) prev.tag = item.tag;
    } else {
      merged.push({ ...item });
    }
  }
  return merged;
}

function applyReplacements(
  payload: string,
  items: Array<{ start: number; end: number; tag: string }>
): string {
  if (!items.length) return payload;
  const merged = mergeRanges(items).sort((a, b) => b.start - a.start);
  let output = payload;
  for (const item of merged) {
    output = output.slice(0, item.start) + item.tag + output.slice(item.end);
  }
  return output;
}

function applyRedactions(
  payload: string,
  detections: Detection[],
  policy: PolicyMatrix,
  decision?: JitDecision
): string {
  const edits = detections
    .filter(d => {
      const action = policy[d.category] ?? "ASK";
      return (
        action === "REDACT" ||
        (action === "ASK" && decision === "mask_and_send")
      );
    })
    .map(d => ({
      start: d.start,
      end: d.end,
      tag: `[REDACTED:${d.category}]`
    }));
  return applyReplacements(payload, edits);
}

/**
 * Masks any BLOCK-classified spans in previews passed to JIT callbacks so
 * raw blocked secrets are never unnecessarily echoed into UI logs or prompts.
 */
function buildSafePreview(payload: string, detections: Detection[], policy: PolicyMatrix): string {
  const masked = detections
    .filter(d => (policy[d.category] ?? "ASK") === "BLOCK")
    .map(d => ({
      start: d.start,
      end: d.end,
      tag: `[BLOCKED:${d.category}]`
    }));
  return applyReplacements(payload, masked);
}

/**
 * Sole outbound provider-bound policy chokepoint.
 * Every outbound model call and gated dispatch must pass through this function.
 */
export async function dispatchThroughPolicyEngine<T>(
  request: DispatchRequest,
  deps: {
    invokeProvider: (destination: DispatchRequest["destination"], payload: string) => Promise<T>;
    requestJit?: (input: {
      detections: SanitizedDetection[];
      destination: DispatchRequest["destination"];
      preview: string;
    }) => Promise<JitDecision>;
    appendAudit?: (event: AuditDispatchEvent) => Promise<void> | void;
    scan?: (payload: string) => Detection[];
  }
): Promise<DispatchResult> {
  const fullPayload = assemblePayload(request);
  let detections: Detection[];
  try {
    const scanned = (deps.scan ?? detectPayload)(fullPayload);
    if (!Array.isArray(scanned)) {
      throw new Error("Scanner returned an invalid result.");
    }
    detections = scanned;
  } catch {
    await deps.appendAudit?.({
      scopeId: request.scopeId,
      destination: request.destination.id,
      jitTier: "tier_3_focused_gate",
      detections: [],
      decision: "scanner_error_blocked"
    });
    return {
      status: "BLOCKED",
      jitTier: "tier_3_focused_gate",
      reason: "Payload scanner failed; outbound dispatch denied (fail-closed).",
      detections: []
    };
  }

  const policy = { ...defaultPolicy(request.destination.type), ...request.policy };
  const safeDetections = sanitizeDetections(detections);
  const blocked = detections.filter(d => (policy[d.category] ?? "ASK") === "BLOCK");
  const redacted = detections.filter(d => (policy[d.category] ?? "ASK") === "REDACT");
  const asks = detections.filter(d => (policy[d.category] ?? "ASK") === "ASK");
  const firstCloud = request.destination.type === "cloud" && request.firstCloudUse === true;
  const needsJit = blocked.length > 0 || asks.length > 0 || firstCloud;

  // Hard BLOCK is non-overridable. Deny immediately without allowing any one-time send.
  if (blocked.length > 0) {
    await deps.appendAudit?.({
      scopeId: request.scopeId,
      destination: request.destination.id,
      jitTier: "tier_3_focused_gate",
      detections: safeDetections,
      decision: "blocked"
    });
    return {
      status: "BLOCKED",
      jitTier: "tier_3_focused_gate",
      reason: "Blocked data category detected; no provider request was made.",
      detections: safeDetections
    };
  }

  let decision: JitDecision | undefined;
  if (needsJit) {
    const preview = buildSafePreview(fullPayload, detections, policy);
    if (!deps.requestJit) {
      return {
        status: "JIT_REQUIRED",
        tier: 3,
        jitTier: "tier_3_focused_gate",
        detections: safeDetections,
        preview,
        destination: request.destination.name
      };
    }
    decision = await deps.requestJit({
      detections: safeDetections,
      destination: request.destination,
      preview
    });
    if (decision === "cancel") {
      await deps.appendAudit?.({
        scopeId: request.scopeId,
        destination: request.destination.id,
        jitTier: "tier_3_focused_gate",
        detections: safeDetections,
        decision: "cancelled"
      });
      return {
        status: "CANCELLED",
        jitTier: "tier_3_focused_gate",
        detections: safeDetections
      };
    }
  }

  if (asks.length && decision !== "send_once" && decision !== "mask_and_send") {
    return {
      status: "JIT_REQUIRED",
      tier: 3,
      jitTier: "tier_3_focused_gate",
      detections: safeDetections,
      preview: buildSafePreview(fullPayload, detections, policy),
      destination: request.destination.name
    };
  }

  const outgoing = applyRedactions(fullPayload, detections, policy, decision);
  if (redacted.length > 0 && (outgoing === fullPayload || redacted.some(d => d.match && outgoing.includes(d.match)))) {
    await deps.appendAudit?.({
      scopeId: request.scopeId,
      destination: request.destination.id,
      jitTier: "tier_3_focused_gate",
      detections: safeDetections,
      decision: "scanner_redaction_unavailable"
    });
    return {
      status: "BLOCKED",
      jitTier: "tier_3_focused_gate",
      reason: "A required redaction could not be safely applied.",
      detections: safeDetections
    };
  }

  const jitTier: JitTier = needsJit
    ? "tier_3_focused_gate"
    : redacted.length > 0
      ? "tier_2_auto_handled"
      : "tier_1_ambient";

  await deps.appendAudit?.({
    scopeId: request.scopeId,
    destination: request.destination.id,
    jitTier,
    detections: safeDetections,
    decision: redacted.length > 0 ? "sent_redacted" : "sent"
  });
  const response = await deps.invokeProvider(request.destination, outgoing);
  return { status: "SENT", outgoing, jitTier, detections: safeDetections, response };
}
