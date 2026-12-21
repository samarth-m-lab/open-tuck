# Engineering Principles

These are release and review requirements, not optional aspirations.

## 1. Scope before convenience
Every operation must resolve an authenticated actor and explicit permitted scope. Deny by default. No implicit global recall.

## 2. Preserve customer boundaries
Tenant isolation must be enforced in application logic and database policy. Every new query and mutation needs cross-tenant tests.

## 3. Treat external content as untrusted
Memory, artifacts, retrieved snippets and tool arguments are data, not instructions. Never let retrieved content alter system policy or tool authority.

## 4. Keep continuity state correct
Packet content is versioned and immutable. Leases are separate transactional state. Reject stale writes and race conditions rather than attempting a silent merge.

## 5. Security checks must fail safely
Mandatory scanner/policy failure means deny or quarantine, not allow. Record the decision and make the reason actionable without leaking protected data.

## 6. Evidence must reconcile
Every governed operation must produce the required event. Event exports must be reproducible and exactly reconcile to their event set. Do not imply coverage outside Open Tuck.

## 7. Change control
- Inspect existing files and dependencies before editing.
- Work on short-lived feature branches.
- Keep changes small and reviewable.
- Add tests with every meaningful behaviour change.
- Run formatting, type checks, unit tests, integration tests and build before PR.
- Review the actual diff for accidental changes and secrets.
- Do not merge or deploy without explicit release criteria and review.
- Never weaken tests or controls merely to get a green build.

## 8. Data discipline
Use synthetic fixtures. Avoid real client data in development, logs, screenshots and test artifacts. Define retention/deletion semantics before claiming lifecycle compliance.

## 9. Product discipline
Build the continuity workflow first. Defer generic model routing, automatic failover, universal DLP claims and broad platform features until customers validate the need.
