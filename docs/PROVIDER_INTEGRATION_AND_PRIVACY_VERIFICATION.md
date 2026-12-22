# Provider Integration and Privacy Verification

**Status:** Implementation and release checklist. Provider claims are not verified merely because an adapter exists.  
**Applies to:** Gemini, OpenAI, Antigravity MCP and OpenAI-compatible local/self-hosted endpoints.

## 1. Integration classes

| System | Integration class | What Open Tuck may do | What it must not imply |
|---|---|---|---|
| Google Gemini | Official Gemini API via Google GenAI SDK; AI Studio or Vertex AI connection | Submit user-approved, policy-checked API requests; capture returned usage where available | Consumer Gemini login automatically grants API access; AI Studio and Vertex have identical billing, regions or data terms |
| OpenAI / ChatGPT | Official OpenAI API via supported SDK/API | Submit policy-checked API requests; capture returned usage where available | ChatGPT subscription includes API credits or API terms equal consumer ChatGPT terms |
| Antigravity | MCP client connecting to Open Tuck Remote MCP Streamable HTTP; local stdio where supported | Read/write only through authenticated, authorised six-tool contract | Antigravity is a normal model API adapter, hidden session restoration, token extraction or unsupported OAuth automation |
| Ollama / LM Studio / vLLM | OpenAI-compatible or native local endpoint adapter, only after compatibility tests | Dispatch through the policy engine to the configured endpoint | “Local” necessarily means offline, no telemetry or no external dependency |

## 2. Capability record required per connection

Persist a versioned capability record with:
- provider and exact product/service;
- model ID and API version;
- connection type (API key, supported OAuth, MCP, local runtime or self-hosted);
- endpoint/region and account/project context;
- supported input/output modalities;
- context and output limits, if known;
- streaming, cancellation and timeout support;
- tool/function calling support and schema compatibility;
- usage/token reporting and cost-estimation availability;
- rate-limit/quota behaviour and provider error mapping;
- network dependencies and data processing location;
- verified timestamp, official source URLs and confidence.

Unknown values must render **Not verified**, not a guessed default. Capabilities are model- and account-specific and can change; do not infer them from the provider brand alone.

## 3. Privacy Passport verification

For each exact connection, verify from current official documentation and the applicable account/contract:
1. Whether submitted API data is used for model training by default, and any opt-in/opt-out exception.
2. Abuse-monitoring retention and whether the account is eligible for modified retention or Zero Data Retention.
3. Endpoint-specific application state, file/vector-store retention and deletion semantics.
4. Data residency/region and subprocessors where documented.
5. Whether prompts, outputs, attachments and tool results have different treatment.
6. Billing/account/project settings that change data use.
7. How a user can revoke credentials and request deletion.

Store evidence URL, date checked, account/product scope and confidence. A generic provider privacy page is not enough to verify an endpoint-specific claim. Do not use blanket statements such as “never trains”, “zero retention” or “fully private” without exact evidence.

## 4. Credential handling

- API keys are entered only into an authenticated first-party connection form over HTTPS.
- Never request a user to paste secrets into chat, issues, commits or screenshots.
- Never return the full secret after save; display only provider and masked suffix/identifier.
- Encrypt at rest using a managed key/envelope-encryption design; separate encryption keys from application data.
- Decrypt only server-side at the moment required for dispatch; keep plaintext lifetime minimal.
- Never put secrets in browser storage, URL, analytics, audit metadata, exception messages or logs.
- Test credentials using a minimal, non-sensitive health request; record only status, latency and safe error code.
- Rotation/revocation invalidates cached credentials and active jobs according to a documented policy.
- Local-only credential storage must use an OS-backed secret store where available or clearly disclose the local encryption/key-management limitation.

## 5. Dispatch contract

Every model API call must be made only inside `dispatchThroughPolicyEngine(request)`. The policy engine must:
1. Resolve the active user, project and destination from trusted server-side context.
2. Assemble the final payload, including prompt, memory, checkpoint, extracted file content and approved tool context.
3. Scan the exact payload that will be sent.
4. apply destination-specific policy and budget/rate-limit gates.
5. Pause on ASK and prevent dispatch on BLOCK or scanner failure.
6. Apply redactions before sending and retain a safe before/after diff reference.
7. Invoke one explicitly selected provider; no silent fallback.
8. Scan and classify provider output before it is stored, recalled or passed to another agent.
9. Record minimal audit and usage metadata, never raw blocked secrets.

Provider output is untrusted input. It must not directly trigger tool execution, filesystem access, permission changes or cross-agent dispatch.

## 6. Antigravity MCP acceptance

- Test the actual Antigravity version and documented connection UX.
- Use Streamable HTTP for hosted Remote Mode; stdio for local mode.
- Require HTTPS, authentication, scope checks, rate limits and revocation.
- Verify Origin handling for browser-facing clients where applicable.
- Confirm the six locked tool names and schemas.
- Test token expiry/revocation, wrong tenant/project, malformed payload, replay and oversized input.
- Do not extract Antigravity consumer OAuth/session tokens or store them as credentials.
- Optional headless CLI use is a separately permissioned local execution capability; verify the official CLI contract before depending on it.

## 7. Local endpoint truthfulness

For each configured local/self-hosted endpoint, verify:
- actual host and process location;
- whether the model process is on the same device, LAN, private cloud or public internet;
- whether telemetry, update checks, model downloads or external services are enabled;
- whether logs persist prompts/outputs;
- whether TLS/authentication are required;
- whether OpenAI-compatible behaviour is complete or partial.

Use distinct labels: **On this device**, **On private infrastructure**, **Remote endpoint**, **Offline verified**. Only show Offline verified after an explicit network-isolation test.

## 8. Release evidence

For every integration, capture:
- connection type and tested model/version;
- exact safe test request class (no secrets);
- successful and failure-path evidence;
- streaming/cancel/timeout behaviour;
- usage and cost reporting accuracy/limitations;
- Privacy Passport source URLs and checked date;
- credential lifecycle test;
- policy dispatch proof and audit event reference;
- unsupported features and known limitations.

A provider integration is **Verified** only after the above evidence is reviewed. Otherwise label it **Partial**, **Unverified** or **Unavailable**.
