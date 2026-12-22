# Founder Decision Gate — 4 January Remote Product

**Purpose:** Remove architecture ambiguity before Antigravity implementation.  
**Decision owner:** Founder.  
**Deadline context:** Target a deployed, testable product before 4 January 2027.  
**This document is not evidence that any decision or deployment has occurred.**

## 1. Decisions that require explicit approval

| Decision | Recommendation | Why | Approval state |
|---|---|---|---|
| Product profiles | Approve Local-Only + separately versioned Remote Mode | Preserves locked v0.1 while enabling hosted collaboration | Pending |
| Remote database | PostgreSQL with RLS + server-side authorisation | Durable shared state and defence in depth | Pending |
| ORM | Drizzle behind storage interfaces | Typed migrations without coupling domain services | Pending |
| Web application | Next.js App Router + TypeScript + Tailwind | Supports authenticated workspace and streaming UI | Pending |
| Authentication | Supabase Auth as first candidate; compare Clerk only if spike identifies a material gap | Likely simplest alignment with Postgres/RLS; avoid parallel auth systems | Pending |
| Hosting | Railway as first candidate for web, worker and Streamable HTTP MCP; compare Render/Fly.io/Vercel split only if a required capability fails | Persistent worker and long-lived HTTP transport need verification | Pending |
| File storage | S3-compatible private object storage with short-lived signed access | Separates large artifacts from relational records | Pending |
| Provider connections | Gemini/OpenAI BYOK API adapters; Antigravity via MCP | Correct separation between model APIs and coding-agent tool client | Pending |
| Production changes | Founder approval for merge, DNS, production secrets and deployment | Prevents unintended production mutation | Pending |

## 2. Recommended decision

Approve the profile/compatibility principle in ADR-003 and permit the ADR-001 deployment spike using Supabase Auth as the first candidate and Railway as the first hosting candidate. Do not treat either vendor as final until the spike verifies:
- HTTPS and custom-domain/TLS behaviour;
- streaming response stability;
- Streamable HTTP MCP session/transport behaviour;
- durable background worker and restart recovery;
- Postgres migrations, backups and restore;
- auth callback, server-side session verification and tenant membership;
- secrets and environment separation;
- deploy rollback and observability;
- actual monthly cost and regional availability.

If the first candidate fails a required test, record the evidence and select the next candidate; do not force a vendor choice to meet a calendar date.

## 3. Scope approval is not implementation evidence

Approval means the team may implement the proposed profile. It does not mean:
- the stack has been provisioned;
- a provider API key exists or is valid;
- a provider connection has passed tests;
- Remote MCP is compatible with the user's installed Antigravity version;
- tenant isolation or Shield is secure;
- the domain is deployed;
- a release gate has passed.

Every item needs observable evidence.

## 4. Approval record

Complete in the repository when the founder decides:
- ADR-001 approved / rejected / revise:
- ADR-002 approved / rejected / revise:
- ADR-003 approved / rejected / revise:
- Supabase Auth spike authorised: yes / no
- Railway spike authorised: yes / no
- Approved implementation branch:
- Approved staging environment:
- Production deploy approval: separate explicit decision; not granted by this document.
- Date and decision note:

## 5. First actions after approval

1. Run hosting/auth spike and write results into ADR-001.
2. Update ADR statuses only after the founder's recorded approval.
3. Confirm staging environment and secret names without exposing values.
4. Create CI checks for typecheck, lint, unit/integration and E2E suites.
5. Begin Sprint 1 with identity, tenant isolation, storage and policy proof tests.
6. Keep a live evidence matrix in each PR and release report.
