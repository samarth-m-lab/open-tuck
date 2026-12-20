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

export type ScanResult = { allowed: boolean; reason: string };
export type JitDecision = "cancel" | "mask_and_send" | "send_once";

export type DispatchRequest = {
  prompt: string;
  files?: Array<{ name: string; text: string }>;
  memories?: Array<{ id: string; content: string }>;
  checkpointContext?: string;
  scopeId: string;
  projectName?: string;
  destination: { id: string; name: string; type: DestinationType };
  firstCloudUse?: boolean;
  policy: PolicyMatrix;
};

export type DispatchResult =
  | { status: "BLOCKED"; reason: string; detections: Detection[] }
  | { status: "JIT_REQUIRED"; tier: 3; detections: Detection[]; preview: string; destination: string }
  | { status: "CANCELLED"; detections: Detection[] }
  | { status: "SENT"; outgoing: string; detections: Detection[]; response: unknown };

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

function collect(text: string, category: DataCategory, label: string, pattern: RegExp, confidence: Detection["confidence"]): Detection[] {
  const flags = pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g";
  const re = new RegExp(pattern.source, flags);
  const found: Detection[] = [];
  for (const match of text.matchAll(re)) {
    if (match.index === undefined || !match[0]) continue;
    found.push({ category, label, match: match[0], confidence, start: match.index, end: match.index + match[0].length });
  }
  return found;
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
  if (secret) return { allowed: false, reason: `Potential ${secret.label} detected; content was not stored or returned.` };
  return { allowed: true, reason: "No supported secret pattern detected. Detection is heuristic and is not comprehensive DLP." };
}

export function defaultPolicy(destination: DestinationType): PolicyMatrix {
  if (destination === "local") return {
    api_keys_secrets: "REDACT", email_address: "ALLOW", phone_number: "ALLOW",
    personal_names: "ALLOW", financial_id: "ALLOW", project_documents: "ALLOW", prompt_injection: "ASK"
  };
  return {
    api_keys_secrets: "BLOCK", email_address: "REDACT", phone_number: "REDACT",
    personal_names: "ASK", financial_id: "ASK", project_documents: "ALLOW", prompt_injection: "ASK"
  };
}

export function assemblePayload(request: DispatchRequest): string {
  const sections = [request.prompt];
  for (const file of request.files ?? []) sections.push(`[Attached file: ${file.name}]\n${file.text}`);
  for (const memory of request.memories ?? []) sections.push(`[Project memory: ${memory.id}]\n${memory.content}`);
  if (request.checkpointContext) sections.push(`[Checkpoint context]\n${request.checkpointContext}`);
  return sections.filter(Boolean).join("\n\n");
}

function applyRedactions(payload: string, detections: Detection[], policy: PolicyMatrix, decision?: JitDecision): string {
  const edits = detections.filter(d => {
    const action = policy[d.category] ?? "ASK";
    return action === "REDACT" || (action === "ASK" && decision === "mask_and_send") ||
      (action === "BLOCK" && d.category !== "api_keys_secrets");
  }).sort((a, b) => b.start - a.start);
  let output = payload;
  for (const item of edits) output = output.slice(0, item.start) + `[REDACTED:${item.category}]` + output.slice(item.end);
  return output;
}

export async function dispatchThroughPolicyEngine<T>(
  request: DispatchRequest,
  deps: {
    invokeProvider: (destination: DispatchRequest["destination"], payload: string) => Promise<T>;
    requestJit?: (input: { detections: Detection[]; destination: DispatchRequest["destination"]; preview: string }) => Promise<JitDecision>;
    appendAudit?: (event: { scopeId: string; destination: string; detections: Detection[]; decision: string }) => Promise<void> | void;
    scan?: (payload: string) => Detection[];
  }
): Promise<DispatchResult> {
  const fullPayload = assemblePayload(request);
  let detections: Detection[];
  try {
    detections = (deps.scan ?? detectPayload)(fullPayload);
  } catch {
    return { status: "BLOCKED", reason: "Payload scanner failed; outbound dispatch denied.", detections: [] };
  }

  const policy = { ...defaultPolicy(request.destination.type), ...request.policy };
  const blocked = detections.filter(d => (policy[d.category] ?? "ASK") === "BLOCK");
  const asks = detections.filter(d => (policy[d.category] ?? "ASK") === "ASK");
  const firstCloud = request.destination.type === "cloud" && request.firstCloudUse === true;
  const needsJit = blocked.length > 0 || asks.length > 0 || firstCloud;

  let decision: JitDecision | undefined;
  if (needsJit) {
    if (!deps.requestJit) return {
      status: "JIT_REQUIRED", tier: 3, detections,
      preview: fullPayload, destination: request.destination.name
    };
    decision = await deps.requestJit({ detections, destination: request.destination, preview: fullPayload });
    if (decision === "cancel") return { status: "CANCELLED", detections };
  }

  // BLOCK is non-overridable. It never reaches a provider, even if the user approves another detection.
  if (blocked.length) {
    await deps.appendAudit?.({ scopeId: request.scopeId, destination: request.destination.id, detections, decision: "blocked" });
    return { status: "BLOCKED", reason: "Blocked data category detected; no provider request was made.", detections };
  }
  if (asks.length && decision !== "send_once" && decision !== "mask_and_send") {
    return { status: "JIT_REQUIRED", tier: 3, detections, preview: fullPayload, destination: request.destination.name };
  }

  const outgoing = applyRedactions(fullPayload, detections, policy, decision);
  if (outgoing === fullPayload && detections.some(d => policy[d.category] === "REDACT")) {
    // No safe transformation was available for a configured redaction rule.
    await deps.appendAudit?.({ scopeId: request.scopeId, destination: request.destination.id, detections, decision: "scanner_redaction_unavailable" });
    return { status: "BLOCKED", reason: "A required redaction could not be safely applied.", detections };
  }

  await deps.appendAudit?.({ scopeId: request.scopeId, destination: request.destination.id, detections, decision: "sent" });
  const response = await deps.invokeProvider(request.destination, outgoing);
  return { status: "SENT", outgoing, detections, response };
}
