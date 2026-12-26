# Open Tuck: Consolidated Audit, Hardening, Brand & SEO Review

**Date:** 2026-12-26
**Scope:** PR #14 implementation review, architecture and security hardening, brand/logo refresh, Master Tuck evaluation, and live `opentuck.com` SEO review.
**Status:** Follow-up branch `feat/audit-hardening-brand-seo` (no merge or production deployment performed without founder approval).

## 1. PR #14 Review & Vision Conformance

PR #14 moved Open Tuck from a basic prototype to a working local-first workspace backed by SQLite, FTS5, six locked MCP stdio tools (`vouch_*`), a single outbound `dispatchThroughPolicyEngine` chokepoint, real provider adapters, and a Carbon and Zinc workspace UI.

Independent audit against Master Specification v1.0, Vision v1.1, and the PMF brief uncovered and fixed the following concrete gaps:

- **SSRF risk on provider `base_url`:** `updateProviderConfig` only checked `http:`/`https:`. Fixed via `assertSafeProviderBaseUrl()` blocking link-local metadata endpoints (`169.254.*`, `metadata.google.internal`, `metadata.goog`, `100.100.100.200`, `fd00:ec2::254`) and embedded URL credentials.
- **Gemini API key in query string:** Moved Gemini calls from `?key=...` to the `x-goog-api-key` header so keys do not leak into proxy logs or URL-based diagnostics.
- **Remembered rule scope drift:** `POST /api/dispatch` previously matched remembered exceptions on `destination_id` alone. Tightened to require both `destination_id` and `destination_type`, preventing a local exception from silently carrying over if a runtime URL is repointed to a remote host.
- **Prompt-injection bypass on memory edit:** `PATCH /api/memories/:id` scanned for secrets but did not re-run `scanForPromptInjection`. Fixed to quarantine edited memories that introduce injection-like patterns.
- **`vouch_flag_status` 100-row scan limit:** Replaced JS filtering over the last 100 scope events with a direct SQLite `json_extract(details, '$.task_id') = ?` query.
- **Missing cryptographic packet checksum:** Added deterministic SHA-256 `packet_hash` on handoff packets so receiving agents can verify snapshot integrity.
- **Ephemeral chat history:** Added persistent, sanitized `messages` table scoped to `scope_id` (`GET /api/messages`, `DELETE /api/messages`, `persist_message: true` on `/api/dispatch`). Raw blocked secrets are never persisted.
- **Destructive UI actions without confirmation:** Added explicit user confirmation on memory deletion, chat clear, and dashboard-only project deletion (`DELETE /api/scopes/:id`, which refuses to delete the last remaining scope).
- **Evidence reconciliation proof:** Added `counts_reconciled` verification field to `exportEvidence()` and displayed it in the printable Vouch Report (`/api/report`).
- **Consumer web handoff gap:** Added a one-click **Copy Markdown brief** button in Tuck Continuity alongside JSON export so work state can move into consumer chat apps without MCP.

## 2. Brand, Logo & UI Assessment

- Refined the **Tucked Fold** SVG mark (`assets/logo-dark.svg`, `assets/logo-light.svg`, `assets/favicon.svg`) with `2px` balanced strokes, explicit interior fill, a sharper yellow fold, and dual Indigo/Cobalt continuity bars that stay legible at 16px favicon size.
- Regenerated crisp PNG variants (`demo/opentuck-favicon.png`, `demo/apple-touch-icon.png`, `demo/opentuck-logo-dark.png`, `demo/opentuck-logo-light.png`) and created a 1200x630 social card (`demo/og-image.png`).
- Aligned `demo/index.html` with the locked Carbon and Zinc + Cobalt/Indigo/Yellow token palette and safe DOM rendering (no `innerHTML` injection).
- Tightened the Chat & Dispatch header layout and added `Ctrl+Enter` / `Cmd+Enter` send shortcut.

## 3. Master Tuck Evaluation

The isolated `src/master-tuck.ts` foundation properly stays behind `OPENTUCK_MASTER_TUCK=1` (`404` by default) and never alters core v0.1 UI or navigation.

Enhancements added in this pass (zero additional cost):
- Structured `decision_queue` surfacing real quarantined memories, active leases blocking handoff, and open-step tasks across projects.
- Gated `opentuck founder-brief` CLI subcommand outputting real SQLite portfolio status as JSON.

What remains deferred (requires separate approval): automated multi-venture connectors (Notion/GitHub/billing APIs), cloud control-plane scheduling, and the Windows local companion.

## 4. Live Website (`opentuck.com`) & SEO Findings

Verified live against `https://opentuck.com` on 2026-12-26:

1. **Duplicate Vercel projects:** Both `open-tuck` (`prj_7UyeY5YKelgL7EsOFktCTMwDIv4k`) and `open-tuck-yv8r` (`prj_o4OsWaWJcOdFHAFj3putNqAuiEEH`) build on PRs. Verified via Vercel API: **`open-tuck-yv8r` owns `opentuck.com` and `www.opentuck.com`**, while `open-tuck` only holds `open-tuck-ecru.vercel.app`. Do NOT delete `open-tuck-yv8r` unless you first transfer the custom domains to `open-tuck`.
2. **Apex redirect without canonical:** `https://opentuck.com/` returns HTTP `308` to `https://www.opentuck.com/`, while the HTML had no `<link rel="canonical">`. Added `<link rel="canonical" href="https://www.opentuck.com/" />`.
3. **Missing `sitemap.xml`:** `https://opentuck.com/sitemap.xml` returned HTTP `404` and `robots.txt` lacked a `Sitemap:` directive. Added `demo/sitemap.xml` and updated `demo/robots.txt`.
4. **`"Demo"` in `<title>` and thin content:** Replaced title with `Open Tuck: Trust every context. Continue every task.`, removed misleading "private AI notebook" framing, added accurate Four Pillars, Local-First Architecture, Is/Is Not boundaries, and FAQ sections, and clearly labeled the interactive sandbox as a client-side simulation.
5. **Missing social/structured metadata:** Added Open Graph, Twitter Card (`summary_large_image`), `apple-touch-icon`, `theme-color`, and JSON-LD (`WebSite` + `SoftwareApplication`).
6. **Why AI Overview reported no indexed site:** `site:opentuck.com` returned 0 indexed pages during audit. The site is only a few days old (deployed 2026-12-23), lacked a sitemap/canonical/JSON-LD, had thin SPA-like copy, and has minimal external backlinks. Google Search Console is not connected in this environment, so indexing status should be verified and submitted manually after deployment.

## 5. Independent Remaining Workstreams

1. **Domain & Vercel cleanup:** Remove duplicate `open-tuck-yv8r` project (after verifying domain assignment), decide apex vs `www`, deploy approved SEO update, and submit `sitemap.xml` in Google Search Console.
2. **Document extraction:** Add safe local PDF/DOCX text extraction with strict size/timeout limits and zero paid services.
3. **OS keychain integration:** Replace `.keystore` fallback on macOS/Windows/Linux with optional OS keychain bindings while preserving env var priority.
4. **Live multi-provider dogfooding:** Run real end-to-end tasks across Ollama, Gemini, OpenAI, and Antigravity/Claude MCP stdio.
5. **Remote Mode (separately versioned):** PostgreSQL + Drizzle + RLS + OAuth + Streamable HTTP MCP endpoint for remote clients (deferred until founder approves hosting/cost gate).
6. **npm publication:** Verify `opentuck` package ownership and publish `v0.1.0` when ready.
7. **Master Tuck Phase 2:** Add read-only GitHub/Notion connectors strictly behind `OPENTUCK_MASTER_TUCK=1` using existing free allowances.
