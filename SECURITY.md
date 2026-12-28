# Security Policy

## Supported versions

The current development branch is experimental. Do not use it with real confidential client data.

## Reporting a vulnerability

Please do not open a public issue containing exploit details, credentials or customer data. Contact the repository owner privately through GitHub's security advisory reporting feature.

## Scope

Open Tuck currently governs only data accessed or written through its policy engine and connected MCP tools. The local v0.1 foundation is not a universal DLP control, production multi-tenant service or compliance certification.

## Known identity limitation (`owner_id`)

In local stdio MCP mode, `vouch_checkpoint` accepts a caller-supplied `owner_id` string. This is used strictly for optimistic concurrency and lease hygiene across local tools/sessions; it is **not** authenticated cryptographic identity and must not be relied upon to defend against a malicious process running as the same local OS user.

For local storage, key protection, retention, and provider boundaries, see [docs/PRIVACY_AND_DATA_LIFECYCLE.md](docs/PRIVACY_AND_DATA_LIFECYCLE.md).
