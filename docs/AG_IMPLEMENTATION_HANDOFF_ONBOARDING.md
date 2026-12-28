# TIME-BOXED EXECUTION OVERRIDE - ONE-WEEK SPRINT

This section overrides any interpretation of the longer checklist that would delay a usable release candidate. The founder has one week for this sprint. Work at high pace, keep PRs small, and report blockers immediately with a workaround.

## Sprint rules
1. Do not redesign the product, replace the architecture, or refactor working code without a demonstrated defect.
2. Do not wait for founder input on engineering decisions that can be safely made within the locked spec.
3. Do not attempt to finish every enterprise/security roadmap item. Focus on the minimum complete first-user journey and release blockers.
4. Reuse current UI components, dependencies, tests and the existing visual system.
5. No paid services, hosted dependencies, telemetry, or new recurring cost.
6. Preserve `main`, existing user data, the six MCP tool identifiers, local-first defaults and the public/private code boundary.
7. Never merge a PR with failing tests or unverified security claims. Keep changes isolated and reversible.
8. Send a concise daily report: merged PRs, open PRs, test evidence, blockers, and next day's concrete target.

## Seven-day order
- **Day 1:** Audit actual local workspace journey and identify hard blockers. Implement the smallest complete onboarding path: launch → Sandbox → create project → save/recall memory → checkpoint/resume → evidence preview. Do not spend the day polishing the public site.
- **Day 2:** Finish onboarding states, empty/error/recovery states, first-run copy and persistence/resume. Test with a genuinely fresh database.
- **Day 3:** MCP setup guide and compatibility matrix. Verify at least two practical hosts end-to-end where test access exists. Mark all untested hosts as unverified; do not fabricate support.
- **Day 4:** Provider setup clarity and connection diagnostics. Keep Sandbox usable without keys. Verify API keys are masked and not logged.
- **Day 5:** Critical security regressions only: scope isolation, ASK/BLOCK zero-outbound, checkpoint concurrency, audit integrity, loopback binding and secret leakage. Fix any real defects found.
- **Day 6:** Clean tarball installation, supported OS/Node CI matrix where practical, Getting Started and troubleshooting. Resolve release-blocking defects.
- **Day 7:** Full acceptance run, real local-workspace demo recording, final GO / CONDITIONAL GO / NO-GO report and founder-only checklist.

## Scope cut if time becomes tight
The non-negotiable deliverable is a reliable offline first-use journey and a truthful, tested install path. If the week is at risk, defer provider UI polish, unverified host integrations, broad documentation expansion and non-critical accessibility refinements. Do not defer fixes to data isolation, outbound policy enforcement, data loss, broken install or misleading security claims.

## Founder availability
Ask the founder only for a decision or account action that cannot be completed safely without them. Batch those requests into one short list; do not interrupt for routine approvals or preference questions. Do not publish the package or merge risky changes without explicit approval.

---

# AG Implementation Handoff: First-Run Onboarding & Working-Product Readiness

**Product:** Open Tuck  
**Base:** `main` at `3be74ef49c888f9f4c77c3edaca21b0e0db039c9`  
**Related active work:** PR #25 (walkthrough video polish). Do not overwrite or duplicate that work.  
**Priority:** P0 usability + release readiness.  
**Cost constraint:** Prefer existing dependencies, local execution and GitHub Actions. Do not introduce paid services or mandatory hosted infrastructure.

## 1. Mission

Move Open Tuck from a technically credible local-first implementation to a product that a non-technical professional can install, understand, configure and use successfully without founder assistance.

The target is a **working v0.1 release candidate**, not a feature-complete enterprise platform. Do not add model routing, automatic failover, hosted team governance, broad integrations, or autonomous orchestration in this task.

The critical user journey must work:

1. Discover what Open Tuck does and what it does not do.
2. Install and launch it on a clean supported machine.
3. Complete first-run setup without an API key by using the offline Policy Sandbox.
4. Create or select a project.
5. Save and inspect a scoped memory.
6. Create a structured checkpoint.
7. Resume that checkpoint in a second supported MCP client / session.
8. See the policy decision and corresponding evidence.
9. Export a truthful, scope-limited Evidence Report.
10. Know exactly how to connect a real local or cloud provider, without confusing a consumer subscription with API access.

**Definition of success:** a first-time user can complete steps 1–9 using the app's guided flow and docs, with no undocumented environment-variable knowledge and no accidental cloud transmission.

## 2. Current state established from repository

The existing repository already has substantial foundations. Preserve and extend them; do not rebuild them.

- TypeScript CLI, local web workspace and MCP stdio server.
- SQLite + FTS5 local persistence.
- Six locked MCP tools: `vouch_list_scopes`, `vouch_recall`, `vouch_save`, `vouch_checkpoint`, `vouch_resume`, `vouch_flag_status`.
- Project/scope-bound memory and continuity packets.
- Separate lease/concurrency state and stale-write conflict handling.
- Policy pipeline with ALLOW / ASK / REDACT / BLOCK concepts, secret and PII detection, injection indicators and quarantine.
- Provider registry for Policy Sandbox, Ollama, LM Studio, vLLM, OpenAI API, Gemini API and Anthropic API.
- Local secret encryption with OS keychain / Windows DPAPI support and file fallback.
- Activity ledger, hash-chain verification, CLI doctor/status and scoped evidence export.
- PDF/DOCX extraction, local UI, security tests and CI.
- Public site has beginner-first copy, an interactive browser sandbox, trust-boundary explanation, sample report, quickstart and walkthrough.

Important distinction: the public browser sandbox is a demonstration. It is not the real local workspace and must never be presented as if it stores user data or executes the local application.

## 3. Key gaps to close

### P0 - First-run experience is still too technical

The current CLI defaults and environment-variable path can make a new user feel they must understand scopes, providers and MCP before they can use the product. The product should guide users through a safe first task.

Implement an onboarding state machine with these stages:

**A. Welcome**
- Explain in one sentence: “Open Tuck keeps project context and task handoffs organised across supported AI assistants, with local policy checks.”
- State clearly: data is stored locally by default; the host decides when to call MCP tools; direct pastes/uploads to external AI apps are outside Open Tuck's control.
- Primary CTA: **Set up Open Tuck**.
- Secondary CTA: **Explore a safe demo**.

**B. Choose how to start**
- **Try offline (recommended):** Policy Sandbox; no API key, provider account, network call or payment required.
- **Connect a local model:** Ollama / LM Studio / vLLM; explain that local means only when the configured endpoint is actually on loopback/on-device. A remote self-hosted URL is an external destination.
- **Connect a cloud API:** OpenAI, Gemini or Anthropic; clearly state that API billing and API credentials are separate from consumer ChatGPT/Gemini/Claude subscriptions.
- Do not require a provider connection to create a project, save memory, checkpoint, resume or inspect evidence.

**C. Create first project**
- Plain-language name and optional description.
- Explain that each project is a separate context boundary.
- Create a sample project only if the user explicitly chooses the sample.
- Do not silently seed fake client data into a real workspace.
- Make the active project/scope visible everywhere.

**D. First guided task**
- A short interactive checklist: save a note → recall it → create a checkpoint → resume it → inspect the event → preview/export report.
- Use harmless sample text only.
- Explain each concept in plain language with optional “Technical details”.
- Provide a reset/clean demo action that only deletes demo data, never a user's real project.

**E. Connect an AI assistant**
- Show only host integrations that are actually verified to support the current local MCP stdio setup.
- Generate copyable configuration snippets for each verified host, using the actual CLI path/command appropriate to the platform.
- Include clear Windows, macOS and Linux variants where required.
- Provide a “Copy config”, “Open setup instructions” and “Test connection” action where technically possible.
- Explain that Open Tuck tools appear inside the host; Open Tuck does not take over the host's chat UI.
- Do not claim that a host supports local stdio if it only supports remote MCP or does not support the required transport.
- If a host cannot be auto-detected, offer manual setup with a copyable config and a verification checklist.

**F. Provider connection**
- A guided provider card with status: Not configured / Configured / Reachable / Error.
- Test connectivity without sending project content. Use a minimal health/model-list request only where supported.
- Never display or log API keys. Show masked hint only.
- Offer “Use Sandbox instead” at every point.
- Do not conflate an MCP connection with a model API connection: they are separate integrations.
- Do not imply that adding an API key connects the consumer web app.

### P0 - Install and launch must be reliable

The README says the npm package is not yet published. Do not publish from AG's task or invent that it is installable.

1. Audit the release workflow and package contents.
2. Ensure `npm ci`, typecheck, build, tests and `npm pack --dry-run` are all enforced before release.
3. Add clean-install smoke tests on supported operating systems and Node versions. At minimum, cover Windows, macOS and Linux if GitHub-hosted runners permit it without paid services.
4. Test actual package tarball installation in a temporary clean project (not just running `dist/index.js` from the repository).
5. Verify `opentuck --help`, `--version`, `doctor`, `ui` and MCP stdio startup.
6. Ensure startup errors are actionable: unsupported Node version, unavailable SQLite FTS5/native binding, occupied port, invalid database path, keychain fallback and corrupt database.
7. Ensure localhost binds only to loopback by default; do not silently expose the workspace to LAN.
8. Ensure app shutdown closes HTTP server and SQLite handles cleanly.
9. Confirm first launch creates a secure application data directory and database with correct permissions where supported.
10. Preserve legacy database detection/migration safety. Never overwrite or discard legacy data silently.

### P0 - Real onboarding docs and connection matrix

Create one canonical **Getting Started** guide for non-technical users. It must answer:
- What Open Tuck is, in plain English.
- What is local, what may leave the device, and what is not covered.
- What is required (supported OS, Node runtime if applicable, install command).
- How to run it for the first time.
- How to use Sandbox without any account/API key.
- How to create a project and complete the first task.
- How to connect each verified MCP host.
- How to connect local model runtimes.
- How to connect cloud APIs and understand billing.
- Where data and keys are stored.
- How to back up, export, delete a project and uninstall.
- How to diagnose common problems.

Add a compatibility matrix: host/client, supported transport, tested OS, tested host version/date, setup method, and known limitations. A host is “verified” only after a real end-to-end connection test, not because a JSON snippet looks plausible.

### P0 - Security and trust verification

The current test suite covers several core invariants, but the release gates need stronger adversarial proof. Review implementation and add tests for:

- Cross-project read, write, recall, checkpoint, resume and evidence-export isolation.
- Missing, malformed and ambiguous scope is denied.
- MCP tools cannot enumerate scopes outside the instance's configured allowlist.
- MCP client-supplied `owner_id` cannot be used to steal/retain a lease or impersonate a trusted identity. If the current local-only threat model accepts this limitation, document it explicitly and do not describe owner_id as authenticated identity.
- Concurrent checkpoint race: only one writer succeeds for a given expected version/lease; stale writes return conflict.
- ASK causes zero outbound calls before explicit user decision.
- BLOCK causes zero outbound calls, including attempts to use “send once”.
- Full payload inspection includes typed prompt, extracted attachments, recalled memories and checkpoint context.
- Scanner timeout/error fails closed or quarantines.
- Redaction preview equals the exact payload sent.
- No raw blocked secret in logs, errors, audit events, reports, test snapshots or console output.
- Hash-chain tampering and missing-event/reconciliation conditions are detected.
- Provider URL validation resists localhost/metadata SSRF and unsafe redirects. Validate resolved destinations and redirect behavior; do not assume checking the initial URL is sufficient.
- CSRF/origin protections, content security policy and localhost-only access are tested.
- File extraction size/zip-bomb limits and malformed files are tested.

Do not claim that pattern-based secret/PII detection catches all sensitive data. Keep the product boundary honest.

### P1 - Make core concepts understandable

Use one consistent vocabulary across app, site and docs:
- **Project** = a client/work boundary.
- **Memory** = a saved fact, decision or approved note.
- **Checkpoint** = a versioned snapshot of unfinished work.
- **Resume** = restore that explicit snapshot into a supported assistant.
- **Privacy review** = inspect what will be sent and why.
- **Activity Ledger** = records Open Tuck operations.
- **Evidence Report** = export of selected recorded events.

Use **Trust Evidence** as the product pillar. “Evidence Report” is the export artifact. Avoid inconsistent labels such as “Trust Centre”, “Vouch Report” and “Proof Log” unless they are intentionally differentiated and explained.

Keep the six locked MCP identifiers unchanged in v0.1. Their internal `vouch_*` prefix is an implementation compatibility detail, not the product name. Do not rename them in this task.

### P1 - Accessibility and mobile usability of local workspace

- Test the real local workspace, not only the public landing page.
- Keyboard-only completion of onboarding and Tier 3 JIT.
- Focus management and screen-reader labels.
- Mobile viewport: no horizontal overflow, usable navigation and inspect drawer.
- Reduced-motion support.
- Empty, loading, error and success states for every onboarding stage.
- Clear confirmation before destructive project deletion/purge.
- Avoid requiring a user to understand JSON before they can connect an assistant.

### P1 - Release documentation and support readiness

- Update README to link to the canonical Getting Started guide and compatibility matrix.
- Add troubleshooting with exact common errors and recovery steps.
- Add a short “What Open Tuck can/cannot see” explainer at setup time.
- Add a privacy/data lifecycle page: stored locally, retention, deletion, backups, key storage, provider boundaries.
- Add a security reporting contact/process in SECURITY.md if missing.
- Add a known limitations page.
- Do not claim SOC 2, ISO, GDPR or DPDP compliance/certification.

## 4. Keep these product decisions locked

- Local-first; no mandatory cloud account or hosted backend for v0.1.
- SQLite + FTS5 for local persistence.
- Local workspace on `127.0.0.1:3141` by default.
- Six locked MCP stdio tools remain unchanged.
- Project scope must be explicit and deny-by-default.
- Packet content is immutable and versioned; lease state is separate.
- All model-bound traffic goes through `dispatchThroughPolicyEngine(request)`.
- ASK pauses before dispatch; BLOCK cannot be overridden by “send once”.
- Scanner/policy failure fails closed or quarantines.
- Trust Evidence reports only Open Tuck-recorded events.
- Open Tuck is not a universal DLP firewall, model router, automatic failover or compliance certification.
- Master Tuck and commercial executive features remain outside the public MIT core. Do not reintroduce private implementation, connectors or proprietary source into this repository.

## 5. Explicitly do not build now

- Autonomous Maker–Checker orchestration.
- Automatic provider failover or model routing.
- Remote hosted team governance / multi-tenant SaaS.
- ABAC, legal holds, external WORM anchoring.
- Signed skills marketplace or mobile app.
- Broad connector catalogue.
- Paid analytics, telemetry or mandatory cloud services.
- Any redesign of the public website that duplicates PR #25.

## 6. Implementation sequence and PR plan

Keep PRs small, reviewable and independently testable. Do not put everything into one giant PR.

**PR A - First-run onboarding (highest priority)**
- Onboarding state, welcome, safe start choice, create first project, guided sandbox task, progress and resume.
- Use existing visual system and current workspace layout. No redesign.
- Ensure no API key is required for the first successful product experience.

**PR B - MCP connection setup**
- Verified host compatibility matrix.
- Platform-aware copyable config snippets.
- Connection test / troubleshooting.
- Clearly distinguish host MCP configuration from model API provider configuration.

**PR C - Provider setup and privacy passport**
- Guided provider configuration and connectivity status.
- Sandbox always available.
- Explain local loopback vs remote self-hosted vs cloud API.
- API-key storage and masking; no secret logging.

**PR D - Security/release hardening**
- Add adversarial and race tests.
- Fix any bypasses found.
- Clean tarball install smoke test.
- OS/Node CI matrix.
- Diagnostics and recovery.

**PR E - Documentation and final acceptance**
- Getting Started, compatibility matrix, privacy/data lifecycle, troubleshooting.
- Update README and website links only where necessary.
- Run complete acceptance suite.

AG may split/merge these into fewer PRs if the changes remain coherent. Do not hold the onboarding PR behind npm publication.

## 7. Required acceptance checklist

A PR is not complete because the page renders or unit tests pass. Attach evidence for each item:

- [ ] Fresh user can start Sandbox without API key or external account.
- [ ] Fresh user can create a project without editing environment variables.
- [ ] Fresh user can save and recall a memory in that project.
- [ ] Fresh user can checkpoint and resume a task.
- [ ] A second scope cannot read the first scope's data.
- [ ] Evidence report reflects the correct scope and reconciles with the ledger.
- [ ] MCP connection works end-to-end in at least two explicitly named, tested hosts.
- [ ] Provider connection test does not transmit project content.
- [ ] API key never appears in UI, logs, errors or audit events.
- [ ] ASK and BLOCK zero-outbound tests pass.
- [ ] Full payload (prompt + file + memory + checkpoint) is inspected.
- [ ] Clean package tarball installs and runs in a temporary project.
- [ ] Windows, macOS and Linux install/runtime status is documented; unsupported platforms are explicit.
- [ ] Local workspace is loopback-only by default.
- [ ] Keyboard and mobile onboarding smoke tests pass.
- [ ] `npm run typecheck`, `npm run build`, `npm test`, and `npm pack --dry-run` pass.
- [ ] No new paid service or mandatory cloud dependency introduced.
- [ ] README and in-app copy preserve the honest governance boundary.

## 8. Founder-only items - do not block AG

These require Samarth's accounts, judgement or real-world participation. AG should prepare the product and give precise instructions, but must not invent completion:

1. **npm ownership/publishing:** Samarth creates/signs into npm, enables 2FA, chooses Trusted Publishing or creates a narrowly scoped token, configures GitHub Actions secret/identity, and explicitly approves the first public release. Never request a token in chat.
2. **Real customer discovery:** Samarth conducts 15–20 interviews with boutique cybersecurity/GRC consultancies and fractional CISOs, observes five workflows and attempts 3–5 paid design pilots. AG can prepare scripts, forms and tracking templates, but cannot claim interviews or PMF.
3. **Real-world host acceptance:** Samarth confirms the exact AI applications and devices he intends to use. AG should first verify what is possible technically and provide a short checklist; do not claim a user's host is connected without a live test.
4. **Release approval:** Samarth reviews the release candidate, privacy wording and package contents before tagging/publishing v0.1.0.

AG must continue all code, tests, documentation, local sandbox and CI work without waiting for these founder-only actions.

## 9. Final deliverables from AG

1. A short audit report: what already worked, defects found, fixes made, and remaining limitations.
2. PR links with test evidence and screenshots/video of the real local onboarding flow.
3. A clean-install test report for each supported OS.
4. The exact founder action list, limited to actions that truly require founder access.
5. A final release recommendation: **GO**, **CONDITIONAL GO**, or **NO-GO**, with explicit reasons.

**Priority rule:** make the first real task work reliably before expanding the roadmap. “98% close” means a near-complete, tested v0.1 release candidate with only account setup, founder acceptance and customer validation outstanding - not a claim of 98% security or PMF.
