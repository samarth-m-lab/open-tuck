# Open Tuck Threat Model

**Scope:** MVP logical design  
**Status:** Initial threat inventory; requires review as implementation details become concrete.

## 1. Security promise boundary

Open Tuck can govern and record context accessed or written through its connected tools. It does not inspect every prompt, uploaded file, model response or unconnected integration. Direct user activity in an AI host may bypass Open Tuck entirely.

## 2. Assets

- Tenant and project boundaries.
- Client facts, evidence, decisions and summaries.
- Handoff packets and artifact references.
- Credentials and authentication/session material.
- Policy configuration and scanner results.
- Audit/evidence events.
- Task leases and version state.

## 3. Threat actors and failure sources

- Malicious or compromised tenant user.
- User with access to one client attempting to enumerate another.
- Compromised MCP host/client or stolen credentials.
- Prompt-injection content embedded in retrieved memory or artifact references.
- Malicious or malformed tool input.
- Concurrent agents or stale clients overwriting task state.
- Scanner outage, timeout or false negative.
- Privileged operator misuse.
- Misconfigured database policy or leaked logs/backups.

## 4. Core threats and required controls

| Threat | MVP control | Verification |
|---|---|---|
| Cross-tenant read/write | Trusted identity mapping, tenant-scoped queries, database RLS | Adversarial tenant isolation tests |
| Project scope confusion | Explicit scope, deny-by-default resolver | Missing/foreign scope tests |
| Secret/PII persistence | Scan before writes; deny/quarantine | Known-pattern test corpus |
| Unsafe retrieved content | Treat content as untrusted data; output policy scan | Retrieval injection fixtures |
| Scanner outage | Fail closed or quarantine | Timeout/error fault injection |
| Stale concurrent checkpoint | Immutable versions, atomic lease and expected-version check | Race/stale-write tests |
| Audit tampering or gaps | Append-only permissions, transactional event/outbox design | Reconciliation and mutation tests |
| Enumeration via error messages | Non-disclosing authorisation errors | Cross-scope response comparison |
| Credential theft | Short-lived scoped credentials, secret storage and rotation (design required) | Auth/session tests |
| Data leakage through logs | Redaction, minimisation and access controls | Log fixture scan |

## 5. Secure defaults

- Deny access when identity or scope is missing/ambiguous.
- Do not trust tenant/project identifiers supplied by a tool caller.
- Do not execute instructions found in memories or retrieved artifacts.
- Never put secrets in test fixtures, commits or telemetry.
- Scanner failures do not silently permit writes or retrieval.
- Keep destructive deletion in a separately authorised dashboard path for MVP.
- Minimise error detail to prevent scope enumeration.
- No broad admin bypass without explicit, audited authorisation.

## 6. Limits

Secret/PII scanners are imperfect. Prompt injection cannot be fully prevented by scanning alone. Least privilege, untrusted-content handling, constrained tool contracts and human review remain necessary. Audit evidence only covers events emitted by Open Tuck.
