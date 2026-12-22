# ADR-002 — Tuck Shield, MCP Transports and Provider Adapters

- **Status:** Proposed — founder approval required where it changes locked contracts.
- **Date:** 2026-12-22
- **Related:** Master Specification v1.0, Governing Product Vision v1.1, ADR-001.

## 1. Policy architecture

Maintain one outbound provider chokepoint: `dispatchThroughPolicyEngine(request)`. Add shared inbound/untrusted-content inspection services without creating a second provider dispatch path. Distinguish:
- **Outbound:** content assembled by Open Tuck and about to be sent to a model/provider.
- **Inbound:** content received from files, memory, tools, MCP servers or providers and about to be stored, shown, recalled or used in a subsequent outbound request.
- **Direct external activity:** prompts/uploads sent outside Open Tuck are not inspected.

### TypeScript contract proposal

```ts
type PolicyAction = "ALLOW" | "ASK" | "REDACT" | "BLOCK" | "QUARANTINE";
type JitTier = "AMBIENT" | "AUTO_REDACT_NOTICE" | "FOCUSED_WHERE_WHAT_HOW";

type DataClass = "credential" | "personal_data" | "client_confidential"
  | "regulated" | "prompt_injection" | "malware" | "unknown";

interface DispatchRequest {
  requestId: string;
  actor: VerifiedActor;
  tenantId: string;
  projectId: string;
  taskId?: string;
  destination: ProviderDestination;
  prompt: string;
  retrievedContext: ContextRef[];
  checkpoint?: CheckpointRef;
  files: Array<{ fileId: string; extractedTextRef: string }>;
  toolOutputs?: UntrustedContentRef[];
  jitDecision?: UserJitDecision;
  idempotencyKey: string;
}

interface PolicyFinding {
  category: DataClass;
  severity: "info" | "low" | "medium" | "high" | "critical";
  location: string;
  detector: string;
  confidence: number;
  action: PolicyAction;
  redactionRef?: string;
}

type DispatchResult =
  | { status: "dispatched"; requestId: string; providerRequestId?: string; redacted: boolean; auditEventId: string; response: ProviderResponse }
  | { status: "approval_required"; requestId: string; findings: SafeFinding[]; payloadDiffRef: string }
  | { status: "blocked"; requestId: string; safeReason: string; auditEventId: string }
  | { status: "quarantined"; requestId: string; safeReason: string; auditEventId: string }
  | { status: "failed"; requestId: string; code: string; retryable: boolean; auditEventId?: string };

async function dispatchThroughPolicyEngine(
  request: DispatchRequest
): Promise<DispatchResult>;
```

`VerifiedActor`, `ProviderDestination`, refs and safe DTOs must be concretely defined in implementation and JSON Schema; never accept client-supplied actor/tenant authority.

### Outbound sequence
1. Authenticate actor and resolve tenant/project/task permissions.
2. Load only authorised context references; re-authorise each reference.
3. Assemble complete payload: prompt + memory + checkpoint + file extraction + approved tool context.
4. Scan complete assembled payload for credentials, PII, configured confidential data and injection indicators.
5. Evaluate project, category, destination and user policy.
6. ALLOW dispatches; REDACT transforms before dispatch and shows the appropriate JIT notice; ASK pauses and requires explicit user action; BLOCK prevents dispatch and cannot be overridden; scanner/policy failure quarantines or fails closed.
7. Record minimised decision metadata and payload hash, never raw blocked values.
8. Call adapter; record provider outcome, usage/cost where available and safe response reference.
9. Inspect provider response as untrusted inbound content before persistence/display/reuse.

### Inbound/untrusted-content controls
- Scan file extraction, retrieved memories, MCP tool output and provider responses for secrets, PII, malicious instructions, malware indicators and unsafe content.
- Treat all model/tool output as untrusted data, not executable instructions.
- Retrieval is permission checked before and after search; search ranking never grants authority.
- Quarantine suspicious content; provide user-visible reason and controlled release path where permitted.
- Prompt-injection detection is heuristic, not a guarantee. Pair with least-privilege tools, constrained schemas, no automatic tool execution and human approval.
- Provider responses are not re-dispatched or saved as memory without the relevant policy checks.
- Do not imply that scanning alone prevents all prompt injection.

## 2. Three-tier JIT mapping

Preserve the existing locked UX semantics:
- Tier 1 AMBIENT: approved low-risk operation; unobtrusive destination/status indicator.
- Tier 2 AUTO_REDACT_NOTICE: automatic allowed masking with visible non-blocking notice and inspectable diff.
- Tier 3 FOCUSED_WHERE_WHAT_HOW: explicit pause and approval for ASK/high-risk/first-cloud-use policy. Display what data, where it goes and why. Hard BLOCK remains non-overridable.
- Store remembered choices only by project + destination + category, with expiry/revocation and no remembered override of hard BLOCK.

## 3. MCP contract

Preserve exactly the six existing identifiers:
- `vouch_list_scopes`
- `vouch_recall`
- `vouch_save`
- `vouch_checkpoint`
- `vouch_resume`
- `vouch_flag_status`

Expose the same schemas/semantics through:
- Local-only stdio transport.
- Hosted Remote Mode Streamable HTTP transport.

Do not expose destructive purge. MCP handlers call shared application services, not DB internals or provider SDKs directly.

### Remote MCP security
- HTTPS only; authenticate every request.
- Prefer supported OAuth flow if client/server support is verified; scoped Bearer token is acceptable for controlled demo if securely provisioned, short-lived/revocable and stored outside source control.
- Bind token to verified user, tenant, project/agent grants and expiry.
- Validate Origin/host where required by MCP transport security guidance; protect against DNS rebinding and CSRF.
- Rate-limit and cap request/response sizes; apply timeouts and cancellation.
- Enforce scope on every tool call and every returned item.
- Audit tool invocation and policy outcome without logging secrets.
- Test expired/revoked token, replay, wrong origin, cross-project scope, oversized payload and concurrent checkpoint writes.
- Do not use legacy HTTP+SSE.

## 4. Provider adapter contract

```ts
interface ProviderCapabilities {
  streaming: boolean;
  tools: boolean;
  files: boolean;
  maxContextTokens?: number;
  supportedModalities: string[];
  verifiedAt: string;
  evidenceRefs: string[];
}

interface ProviderAdapter {
  readonly id: string;
  getCapabilities(): Promise<ProviderCapabilities>;
  dispatch(input: SanitisedProviderPayload, signal: AbortSignal): Promise<ProviderResult>;
  healthCheck(): Promise<ProviderHealth>;
  estimateCost?(usage: ProviderUsage): Promise<CostEstimate | null>;
}
```

Adapters:
- Google Gemini: official Google GenAI SDK; AI Studio/Vertex AI connection distinction.
- OpenAI: official OpenAI SDK; API, not consumer web subscription.
- Local/self-hosted: OpenAI-compatible adapter, with tested endpoint-specific capabilities.
- Antigravity: MCP coding agent integration, not automatically a normal model API adapter. Optional local headless runner is a separately permissioned execution adapter. Do not claim an SDK until official support is verified.

Only policy dispatch service may invoke provider adapter `dispatch`. Provider adapter cannot bypass scanner, authorisation, redaction, audit or budget gates. No silent provider failover.

## 5. Privacy Passport schema proposal

```ts
interface PrivacyPassport {
  connectionId: string;
  provider: string;
  productOrModel: string;
  connectionType: "api_key" | "oauth" | "mcp" | "local_runtime" | "self_hosted" | "ide_agent";
  endpointLocation: "on_device" | "user_infrastructure" | "provider_region" | "unknown";
  dataPath: string;
  networkRequired: "yes" | "no" | "conditional" | "not_verified";
  trainingUse: "excluded_by_default" | "opt_in" | "included" | "not_verified";
  retention: string;
  deletionTerms: string;
  sourceUrls: string[];
  accountOrPlanScope: string;
  verifiedAt: string | null;
  confidence: "high" | "medium" | "low" | "not_verified";
}
```

Use `not_verified` until official evidence for exact product/account/region/connection is checked. Do not infer from provider brand or consumer plan.

## 6. Credential lifecycle and budget gate

- Connect/test/disconnect/rotate/revoke; show last verified and health.
- Encrypt BYOK credentials server-side using vetted key management; do not persist plaintext.
- Never expose secret values after initial submission; show masked identifiers only.
- Before dispatch, enforce tenant/project/connection budget and rate-limit policy.
- If cost/usage cannot be measured, show unavailable/estimated; do not fabricate.
- Budget exceedance must pause for explicit approval or block according to user policy.
- Persist minimised usage metadata and source; do not store provider request bodies unnecessarily.

## 7. Acceptance tests

- No provider adapter call can occur except through policy dispatch.
- Full assembled payload scanned, including prompt, memory, checkpoint and extracted file.
- Tier 2 redaction occurs before provider invocation and diff is available.
- Tier 3 ASK pauses until approval.
- BLOCK produces zero provider calls and cannot be overridden.
- Scanner timeout/error fails closed/quarantines.
- Retrieved malicious content is treated as untrusted; no automatic tool execution.
- Provider response is scanned before storage/reuse.
- MCP tool identifiers and schemas match locked contract in both transports.
- No purge tool exposed.
- Expired/revoked MCP token denied; cross-scope call denied.
- Provider credentials absent from browser bundle, logs and audit events.
- Budget and rate-limit controls prevent unapproved dispatch.
