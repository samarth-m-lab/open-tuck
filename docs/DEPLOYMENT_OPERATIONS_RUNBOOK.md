# Hosted Deployment and Operations Runbook

**Status:** Required operating procedure for Remote Mode; vendor-specific commands are added after ADR-001's deployment spike.  
**Target:** Staging first, then founder-approved production at https://opentuck.com.

## 1. Environments

Maintain strict separation:
- **Local development:** synthetic data; local SQLite; no production credentials.
- **Staging:** separate domain, database, auth project/tenant, object storage and provider credentials; synthetic test data only.
- **Production:** isolated database, auth configuration, secret namespace, backups, monitoring and least-privilege operators.

Never reuse staging provider keys, auth secrets, database credentials or signing keys in production. Do not use real client information in staging.

## 2. Pre-provisioning checklist

Record provider, account owner, region, resource identifier and date for:
- application hosting and persistent worker runtime;
- PostgreSQL database and automated backups;
- auth provider and callback/redirect URLs;
- object storage and file scanning/quarantine;
- domain DNS, TLS and health-check route;
- encryption/KMS key and rotation owner;
- monitoring, error tracking and alert delivery;
- email/transactional notifications if required;
- provider API accounts and separate staging/production keys.

Vendor selection is governed by ADR-001; do not provision two competing auth stacks or duplicate hosting platforms.

## 3. Environment variable contract

The implementation must publish a checked-in `.env.example` containing names, descriptions and safe placeholders only. Never commit actual values.

Expected categories (final names must match implementation):
- runtime: `NODE_ENV`, `APP_BASE_URL`, `PORT`;
- database: `DATABASE_URL`, optional migration-only URL;
- auth: issuer/project URL, public client ID where applicable, server secret/JWKS configuration;
- session/cookies: signing/encryption keys and allowed origins;
- credential vault: KMS/key reference and encryption key version;
- storage: bucket name, endpoint, credentials via secret manager;
- worker: queue/worker identity, concurrency and lease settings;
- security: allowed origins, rate-limit configuration, scanner settings;
- observability: log/trace exporter credentials;
- provider API keys: stored through the credential vault, not ordinary public environment variables.

Prefix browser-exposed variables only when intentionally public. Never put private keys in `NEXT_PUBLIC_*` or equivalent client-exposed configuration.

## 4. Deploy sequence

1. Confirm clean branch, reviewed PR, passing CI and approved ADRs.
2. Provision staging resources and set secrets through the platform secret manager.
3. Apply additive database migrations; verify schema version and backup.
4. Deploy application and worker from the same reviewed commit.
5. Verify health, readiness, DB connectivity, queue processing and MCP endpoint.
6. Verify auth callback, cookie flags, CSRF/origin controls and tenant isolation.
7. Run smoke tests with synthetic data and test provider credentials.
8. Run the complete E2E suite and inspect security/audit evidence.
9. Verify streaming, task cancellation, worker restart and persistent state.
10. Verify backup/restore and documented rollback.
11. Prepare production change summary and rollback point.
12. Obtain explicit founder approval before production deploy or DNS changes.

## 5. Health and monitoring

Expose separate liveness and readiness signals. Readiness should check required dependencies without exposing credentials or sensitive records.

Monitor:
- request/error rate and latency;
- provider latency, safe error categories and timeout rate;
- worker queue depth, oldest job age and retry count;
- DB pool health, connection saturation and migration state;
- MCP auth failures, rate limits and invalid-origin attempts;
- scanner failure/quarantine counts;
- task cancellation and lease expiry;
- audit append/verification failures;
- storage/file scan failures;
- budget threshold and usage anomalies.

Logs must be structured and minimised. Never log prompts, raw file content, provider credentials, session tokens or raw blocked secrets by default. Access to diagnostic payloads must be explicit, scoped and audited.

## 6. Backup, restore and recovery

- Define RPO/RTO before production launch; do not invent a recovery promise.
- Enable encrypted automated database backups and verify retention.
- Back up object storage and encryption-key recovery metadata separately.
- Test restore into an isolated environment before release.
- Verify restored row counts, hashes, checkpoint version monotonicity and audit-chain integrity.
- Document key loss/revocation and compromised credential procedures.
- Do not claim backup success merely because a backup job is configured; perform a restore test.

## 7. Incident response

For suspected credential exposure, tenant data leakage, audit tampering or remote compromise:
1. Contain affected service/connection and revoke credentials/tokens.
2. Preserve relevant minimal logs and integrity evidence without copying secrets.
3. Determine affected tenants, projects, artifacts and time window.
4. Disable affected integration or Remote Mode if isolation cannot be trusted.
5. Notify the founder and follow applicable legal/contractual notification duties.
6. Patch, rotate keys, restore if needed and run regression tests.
7. Record timeline, root cause, scope, remediation and evidence.

Do not claim legal compliance or define notification deadlines without jurisdiction- and contract-specific review.

## 8. Rollback

- Keep last known-good application and worker artifacts.
- Separate app rollback from database rollback; prefer forward-compatible migrations.
- Stop workers before incompatible schema changes.
- Roll back only after checking data compatibility and queued jobs.
- Restore database only under an approved recovery procedure; restoration can discard later writes.
- Verify MCP, auth, storage, policy chokepoint, audit chain and core continuity after rollback.

## 9. Operational sign-off

Before production:
- ADR approvals recorded;
- environment separation verified;
- secret scanning and credential-leak tests pass;
- tenant/project isolation tests pass;
- scanner fail-closed tests pass;
- all release E2E cases pass;
- backup restore completed;
- dashboards/alerts active;
- incident and rollback owner identified;
- production domain/TLS/health checked;
- founder approves the exact commit and deployment target.
