# OpenVouch Product Specification

**Status:** Locked v1.0  
**Authority:** [Locked Master Specification](LOCKED_MASTER_SPEC_V1.md)  
**Date:** 20 December 2026

This file is an index and implementation-facing summary. In any conflict, the locked master specification is authoritative.

## Product

OpenVouch is a local-first AI workspace and MCP service that provides client-scoped project memory, versioned task handoffs and transparent, user-controlled data sharing.

## Foundational promises

1. Your AI, your choice — on-device Ollama / LM Studio or user-configured external cloud providers.
2. Your data, your rules — per-category Allow, Ask me, Redact and Block, enforced locally.
3. Your work, everywhere — user-confirmed structured handoff packets resumed in another supported assistant.

## v0.1 user experience

- Calm two-pane localhost workspace at `127.0.0.1:3141).
- Wide centre chat and left navigation.
- Payload & Policy Inspector collapsed by default; opens on Inspect or a JIT gate.
- Three JIT tiers: Ambient/Silent; Auto-Handled Toast; Focused JIT Gate.
- Focused JIT card presents What, Where and How, exact outgoing text inspection, destination/egress status and Remember my choice scoped to project + destination.
- Local vs External Cloud indicators must be visually distinct.

## Policy defaults

| Category | Local | External cloud |
|---|---|---|
| API keys & secrets | REDACT | BLOCK |
| Email address | ALLOW | REDACT |
| Phone number | ALLOW | REDACT |
| Personal names | ALLOW | ASK |
| Financial / ID | ALLOW | ASK |
| Project documents | ALLOW | ALLOW |

Detection basis, JIT behavior and policy precedence are specified in the locked master. Scanner failures fail closed. The full assembled payload must be inspected, including prompt, extracted file text, retrieved project memories and checkpoint context.

## Architecture invariant

All outbound model calls pass through one function: `dispatchThroughPolicyEngine(request)`. Direct provider calls from UI, chat routes, file analysis or MCP tools are prohibited.

## v0.1 modules and MCP surface

Six north-star modules: Vouch Memory, Vouch Shield, Vouch Continuity, Vouch Skills, Vouch Governance and Vouch Trust Centre.

Six MCP tools:
- `vouch_list_scopes`
- `vouch_recall`
- `vouch_save`
- `vouch_checkpoint`
- `vouch_resume`
- `vouch_flag_status`

Destructive scope deletion is authenticated UI/CLI-only and never an agent-callable MCP tool in v0.1.

## Release gates

All seven gates in the locked master are mandatory: zero-bypass proof; true Ask-me interception; full payload inspection; hard project isolation; explicit cloud warning; verified continuity with stale-lease 409; honest hash-chained ledger without raw blocked secrets.

## Explicit boundaries

OpenVouch does not govern prompts/files sent directly to external applications, does not guarantee downstream provider handling, does not clone hidden sessions, and does not provide formal compliance certification. Trust reports cover recorded OpenVouch events only.
