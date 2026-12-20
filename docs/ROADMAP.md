# OpenVouch Roadmap

The sequence below follows the Product & PMF Brief (20 December 2026). Dates are intentionally not committed.

## Wave 0 — Discovery and concierge validation

**Goal:** prove the repeated workflow before building a production-grade platform.

- Interview 15–20 boutique cybersecurity/GRC consultancies and fractional CISOs.
- Ask for the last time work moved between AI tools and what context was reconstructed.
- Observe five real workflows.
- Run manual handoff packets and a simple scoped memory store.
- Measure reconstruction time, packet completeness, corrections and trust.
- Offer 3–5 paid design pilots with a defined workflow.
- Record objections, actual workaround, buyer and budget owner.

**Gate:** proceed when a repeated problem, scope/evidence value and willingness to pay are evidenced. Do not infer PMF from compliments or free sign-ups.

## Wave 1 — Continuity wedge MVP

Build only the end-to-end job:
- Identity, tenant/project scopes and deny-by-default access.
- Inspectable, provenance-aware Vouch Memory.
- Checkpoint/resume packet with immutable versions.
- Atomic lease separate from packet content.
- Narrow secret/PII checks on OpenVouch writes and retrieval outputs.
- Append-only events and truthful Trust Evidence export.
- Six MCP tools: list_scopes, recall, save, checkpoint, resume, flag_status.

**Release gate:** isolation, stale lease, scanner fail-closed/quarantine and report reconciliation tests pass.

## Wave 2 — Governance expansion

Only when paid customers request and fund it:
- Team roles and ABAC.
- Retention controls and legal-hold workflows.
- Stronger vault controls.
- External audit anchoring.
- Additional operational and administrative controls.

## Wave 3 — Ecosystem

Only after core retention is established:
- Signed Skills.
- Additional connectors.
- Broader distribution and integrations.

## Metrics

- Time to reconstruct task state before/after.
- Checkpoint completion rate.
- Resume success and correction rate.
- Weekly repeat checkpoint/resume per engagement.
- Scope-denial and false-positive rates.
- Scanner errors and quarantine rate.
- Paid pilot conversion and renewal.
- Support time per active engagement.
