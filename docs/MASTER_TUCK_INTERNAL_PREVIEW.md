# Master Tuck: Internal Founder Preview

**Programme:** Operation Magenta  
**Status:** Approved direction; internal founder-only preview; not part of the current v0.1 implementation scope.  
**Product:** Open Tuck  
**Audience:** Founder / internal team / Antigravity implementation agent  
**Visibility:** Internal only. Do not expose in public UI, public docs, marketing, or standard user onboarding.

## 1. Purpose

Master Tuck is a planned premium executive-assistant capability built on top of Open Tuck. It is intended to coordinate the founder's portfolio of ventures, existing AI tools, automations, operational workflows, and decision queue.

The founder will use Open Tuck as the primary workspace for managing projects. Master Tuck is the private executive caretaker within that workspace: it should consolidate operational state, coordinate permitted agents, identify revenue opportunities, and bring the founder a concise daily set of decisions.

The internal programme for operating all founder ventures through Open Tuck is named **Operation Magenta**.

## 2. Product positioning

- **Open Tuck** remains the core product and retains its existing brand, design system, UX, product boundaries, and locked v0.1 specification.
- **Master Tuck** is a future premium capability / executive orchestration layer.
- **Operation Magenta** is the internal founder deployment and dogfooding programme, not a public product name.
- Master Tuck's intended character is a composed, anticipatory, discreet, resourceful executive caretaker. It is not a generic chatbot or a flashy robot persona.

## 3. Non-negotiable product boundaries

1. Do not redesign, re-theme, or otherwise alter the existing Open Tuck interface to accommodate Master Tuck.
2. Do not change or reinterpret the locked Open Tuck v0.1 specification, six MCP tools, security boundary, local-first workspace, or existing product promises.
3. Do not merge Master Tuck into the core v0.1 critical path.
4. Keep the capability isolated behind an internal feature flag and a founder-only workspace / entitlement.
5. Do not expose unfinished Master Tuck functionality to standard users or public marketing.
6. Keep founder portfolio data isolated from other Open Tuck users and tenants.
7. Reuse Open Tuck primitives where appropriate (governed context, task continuity, policy checks, evidence), but do not force the broader executive product into the core product architecture.
8. No broad permissions by default. Agent actions must use scoped permissions, audit records, and explicit approval gates.

## 4. Founder use case

The founder is operating three ventures:
- **CNSLT:** Beacon, Journal, Field Guide, safe course creation and maintenance, student acquisition/follow-up, payments, consulting and social content distribution.
- **Clover Lane Kids:** Otis and Wicket, long-form children's YouTube production, editing/review, publishing, channel growth and analytics.
- **Open Tuck:** product development, engineering coordination, customer discovery, client acquisition and monetisation.

Existing tools and responsibilities are distributed:
- Gemini handles CNSLT and Snaarthjbr content workflows.
- ChatGPT supports research, resource creation, automation design and coordination.
- Antigravity handles software development, including Open Tuck.
- GitHub Actions runs repeatable automation, including Clover Lane video workflows.
- A local model on the founder's Windows machine should handle economical/private routine inference when available.

These are current working allocations, not hard-coded provider dependencies. Provider and model selection must remain configurable.

## 5. Required executive experience

Master Tuck should give the founder one concise daily briefing with:
- What changed across each venture since the previous briefing.
- What was completed, failed, blocked, or is waiting on another actor.
- Revenue, leads, payments, and commercial opportunities where connected data is available.
- The decisions that require the founder today, ranked by consequence and urgency.
- A proposed schedule fitting the founder's available decision window (currently planned around two hours, configurable).
- Direct links to the relevant GitHub issue/PR, website, document, video review, CRM record, or other source.
- A clear recommendation, rationale, consequence of inaction, estimated decision time, and approve/reject/defer controls for each decision.

The system should optimise for revenue progress, business growth, reduced founder dependency, predictable maintenance, and protected personal/health time. It must not manufacture work when no meaningful action is required.

## 6. Agent and operating model

Proposed specialist responsibilities:
- Executive Agent: portfolio-wide synthesis, prioritisation, delegation and founder briefing.
- CNSLT Agent: publishing, academy/course operations, student pipeline, marketing and revenue.
- Clover Lane Agent: Otis/Wicket production pipeline, review, publishing and analytics.
- Open Tuck Agent: engineering, GitHub, releases, customer discovery and sales pipeline.
- CFO Agent: business-wise revenue, expenses, collections, subscriptions and profitability.
- Marketing Agent: cross-platform distribution, campaigns, audience growth and acquisition.
- Operations/Maintenance Agent: recurring health checks, backups, security checks, failed-job detection and recovery.

These are logical roles, not a requirement to deploy seven independent LLMs. Prefer a shared orchestration engine with scoped specialist workflows and model routing.

## 7. Runtime architecture direction

Target a hybrid always-on model:
- Cloud control plane runs scheduling, event ingestion, task queues, monitoring, notifications and permitted cloud execution 24/7.
- Windows companion runs when the founder's PC is available and provides local model inference, local file access and private processing.
- Local inference must not be assumed available while the Windows machine is powered off. Tasks requiring local inference should queue and resume when the companion reconnects.
- The Windows companion should initiate outbound authenticated connections; do not expose Ollama or other local inference endpoints directly to the public internet.
- Cloud models remain available for tasks that require stronger reasoning, research or generation.
- All integrations and model providers must be replaceable/configurable.

Potential stack for evaluation (not yet locked): Next.js UI; TypeScript/Node orchestration; Supabase/Postgres for structured operational state; durable queue/scheduler; Ollama on Windows; Gemini/OpenAI APIs; GitHub Actions for repository and media workflows. Reuse existing infrastructure where sensible, but isolate Master Tuck's data and permissions.

## 8. Permission and approval model

Classify actions at minimum:
- Routine, low-risk: may execute automatically within a defined scope.
- Reversible: may execute and report, with event logging.
- Judgement required: prepare recommendation and ask founder.
- Financial commitment: explicit founder approval.
- External communication: follow channel-specific permission rules; default to draft/review until explicitly authorised.
- High-risk/security-sensitive: stop and escalate.

Production merges, sending commercial proposals, issuing refunds, making purchases, changing access controls, deleting data, and other consequential actions must not be silently performed. Every action must have an identifiable actor, scope, policy decision and outcome.

## 9. Commercialisation

Master Tuck is intended to become a premium upcoming Open Tuck feature for general availability. The founder receives early private access for dogfooding under Operation Magenta.

Do not expose pricing, entitlement implementation, or public claims yet. Validate the founder workflow first, then decide packaging, limits, security model, and GA readiness based on evidence.

## 10. Suggested implementation sequence

1. Define isolated founder workspace, feature flag and data boundaries.
2. Establish unified venture registry, task registry, event log and source-link model.
3. Build Executive Agent briefing and two-hour decision scheduler.
4. Connect existing tools and project workflows incrementally.
5. Add specialist agent workflows and approval controls.
6. Add revenue pipeline visibility and attribution.
7. Add recurring maintenance and proactive monitoring.
8. Evaluate local Windows companion and Ollama integration.
9. Dogfood under Operation Magenta; measure founder time saved, decision latency, task completion, revenue pipeline progress, failure rates and personal-time interruptions.
10. Only after validation, plan a premium preview and eventual GA release.

## 11. Explicit non-goals for current Open Tuck v0.1

- No immediate implementation of a full multi-business agent platform.
- No change to the existing Open Tuck visual design or navigation.
- No change to the locked six MCP tools.
- No universal browser/prompt surveillance claims.
- No assumption that local inference is continuously available.
- No automatic sending/spending/production mutation without defined permissions and approval.

## 12. Instruction to Antigravity

Treat this document as an approved direction for a future isolated premium feature and internal founder preview. Acknowledge it in planning and preserve it as a separate workstream. Do not start broad implementation or modify existing Open Tuck design/core v0.1 scope as part of unrelated current PRs. First propose the smallest additive architecture and feature-flag/data-isolation plan when implementation is explicitly scheduled. Existing Open Tuck tests, locked specifications and design must remain unchanged and passing.


## 13. Cost discipline: zero-additional-cost-first

This is a core product and implementation constraint for Master Tuck.

1. **No new spend by default.** Do not purchase subscriptions, API credits, hosting, databases, domains, automation services, or paid integrations unless the founder explicitly approves the cost.
2. **Use existing entitlements first.** Evaluate already-connected ChatGPT, Gemini, GitHub, Vercel, Supabase, Notion and other existing tools before proposing a new service. Do not assume a paid plan includes unlimited API usage or that consumer subscriptions cover API calls.
3. **Prefer free/local execution.** Use existing GitHub Actions quotas, current hosting/database allowances, and local Windows inference (e.g. Ollama) where technically appropriate. Check limits, reliability, privacy and maintenance cost before selecting an option.
4. **No duplicate infrastructure.** Reuse existing deployments, databases, workflows and credentials where safe. Do not provision a second cloud stack merely for architectural neatness.
5. **Cost-aware routing.** Route routine classification, summarisation and deterministic tasks to local/free options where quality is sufficient. Use paid frontier-model/API calls only when they materially improve the result or are required.
6. **Approval before spend.** Any new recurring fee, usage-based API billing, paid plan upgrade, cloud resource or paid third-party integration requires a short proposal showing purpose, alternatives, expected monthly cost, usage assumptions and why existing resources are insufficient. No automatic purchase or upgrade.
7. **Show the real cost.** Track estimated and actual cost per workflow/provider where measurable. Alert before quotas or budget thresholds are exceeded. Distinguish zero marginal cost from services that are already paid for.
8. **Do not compromise security to save money.** Never expose local inference endpoints, share credentials, disable required controls, or store sensitive data in an unsuitable free service to avoid cost.

### Decision rule

Before adding any paid dependency, answer:
- Can an existing connected tool or entitlement do this?
- Can the existing local Windows machine handle it?
- Can the current GitHub/Vercel/Supabase/Notion allowances handle it?
- Can the workflow be simplified or run on demand instead of continuously?
- What is the cheapest safe option, and what measurable benefit justifies the cost?

If no clear benefit justifies the spend, do not add it. Master Tuck must be useful and operationally disciplined before it becomes expensive.

## 14. Internal Preview Implementation Status (Updated 2026-12-28)

Strictly isolated behind `OPENTUCK_MASTER_TUCK=1` (`404` / exit 1 by default; zero impact on standard v0.1 UI or 6 locked MCP tools):
- **Portfolio & Ledger Summary:** Real SQLite project counts, quarantined memories, active leases, open tasks, and audit-chain integrity check.
- **Decision Window Scheduler:** Ranks items by priority (`high`, `medium`, `normal`), attaches estimated minutes, rationale, consequence of inaction, and source references, and splits into `scheduled_today` vs `deferred_to_next_window` (default 120 minutes, configurable via `--window` / `?window=`).
- **Zero-Additional-Cost Posture:** Reports ready local providers vs configured cloud providers (`env` / `local_encrypted`) without fabricating billing totals.
- **Executive Markdown Briefing:** `opentuck founder-brief --format md` outputs a concise daily briefing.
- **Opt-In Read-Only GitHub Signals (`src/providers/github-readonly.ts`):** GET-only, pinned to `https://api.github.com`, 5s timeout, off unless caller explicitly supplies `--github-repo` / `?github_repo=` / `OPENTUCK_MASTER_TUCK_GITHUB_REPO`. Surfaces CI failures, open PRs, and open issues without mutating anything.
- **Opt-In Read-Only Notion Signals (`src/providers/notion-readonly.ts`, Phase 3):** Search-only (`POST /v1/search`), pinned to `https://api.notion.com`, 5s timeout, off unless caller explicitly supplies `--notion` / `?notion=1` / `OPENTUCK_MASTER_TUCK_NOTION=1` with `NOTION_API_KEY` or `NOTION_TOKEN`. Surfaces recently edited pages/databases and discloses auth/API errors honestly under `## Connector Warnings`.

Still deferred (requires explicit founder approval):
- Revenue / billing connectors.
- Always-on cloud scheduler / control plane.
- Windows local companion runtime.
- Any exposure in standard Open Tuck UI or public docs.

