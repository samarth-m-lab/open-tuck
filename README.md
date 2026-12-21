# Open Tuck

**Trust every context. Continue every task.**

Governed context and work-continuity infrastructure for professionals who use multiple AI assistants.

## Product boundary

Open Tuck provides one MCP-connected service for controlled access to client-scoped project memory and versioned task handoffs, with policy checks and an evidence trail for actions that pass through Open Tuck.

Open Tuck is not:
- A model router or inference gateway.
- Automatic provider failover.
- A universal DLP firewall that inspects every prompt, file, or model response.
- A compliance certification or guarantee.

The host application decides when its MCP client calls Open Tuck. Only data accessed or written through connected Open Tuck tools is within this governance and audit boundary.

## Initial customer hypothesis

Boutique cybersecurity / GRC consultancies and fractional CISOs:
- 3–20 practitioners.
- 5–20 active client engagements.
- Use two or more AI tools weekly.
- Handle confidential client evidence and recurring assessments.

This is a hypothesis, not validated product-market fit.

## MVP outcome

Preserve client-scoped work state and resume it safely in another supported AI client.

### Wave 1 scope
1. Identity, tenant and project scopes; deny-by-default access.
2. Human-readable, inspectable Tuck Memory with provenance and retention metadata.
3. Versioned Tuck Continuity packets and atomic leases kept separate from packet content.
4. Narrow Tuck Shield checks on writes and retrieval outputs; deny or quarantine on policy failure.
5. Append-only event records and a scoped Trust Evidence export.
6. Six initial MCP tools: `list_scopes`, `recall`, `save`, `checkpoint`, `resume`, `flag_status`.
7. Destructive memory deletion is dashboard-only in the MVP.

## Installation status

The planned CLI package name is `opentuck` (`npx opentuck`). The npm package has not yet been published; do not treat the command as installable until the first verified release.

## Build principles

- Least privilege and explicit scope on every operation.
- Fail closed or quarantine when mandatory security checks fail.
- Treat untrusted retrieved content as data, never as instructions.
- Keep task packet content separate from lease/concurrency state.
- Make provenance, version and actor visible.
- Test tenant isolation, stale leases, scanner failures and audit reconciliation.
- Do not claim coverage beyond the connected tool boundary.
- No production deployment until security and release gates pass.

## Project documents

- [Product specification](docs/PRODUCT_SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Threat model](docs/THREAT_MODEL.md)
- [MVP roadmap](docs/ROADMAP.md)
- [Engineering principles](docs/ENGINEERING_PRINCIPLES.md)
- [Decision log](docs/DECISIONS.md)

## Status

Pre-PMF / concept stage. No customer interviews, paid pilots, activation, retention or renewal evidence is represented as completed in this repository.
