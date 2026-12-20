# OpenVouch

**Trust every context. Continue every task.**

OpenVouch is a local-first MCP server for project-scoped AI memory and versioned task handoffs. It helps an AI client save approved context, checkpoint unfinished work, and resume it in another MCP-compatible client.

> **Boundary:** OpenVouch governs only data accessed or written through its connected MCP tools. It is not a universal prompt firewall, model router, or compliance certification.

## Why OpenVouch?

Switching between AI assistants often means reconstructing project context and unfinished work. OpenVouch gives connected clients a shared, explicitly scoped place for:
- **Vouch Memory** — inspectable project facts and decisions.
- **Vouch Continuity** — versioned handoff packets with next steps and verification state.
- **Vouch Shield** — narrow secret-pattern checks on supported writes and retrievals.
- **Trust Evidence** — event records for actions performed through OpenVouch.

## Quick start

Requirements: Node.js 20.19+ and npm.

```bash
git clone https://github.com/samarth-m-lab/open-vouch.git
cd open-vouch
npm install
cp .env.example .env
npm run dev
```

The default local scope is `demo-client`. Configure additional local scopes with `OPENVOUCH_SCOPES` as a comma-separated list. The SQLite database is created at `./data/openvouch.sqlite` by default.

## MCP tools

| Tool | What it does |
|---|---|
| `list_scopes` | Lists scopes configured for this local instance |
| `save` | Saves a scoped memory after narrow secret-pattern checks |
| `recall` | Searches memory within one explicit scope |
| `checkpoint` | Creates an immutable handoff version with concurrency checks |
| `resume` | Retrieves the latest packet for a task and scope |
| `flag_status` | Returns recent events for a task in a scope |

### Example workflow

1. Configure a scope such as `client-acme`.
2. Ask your MCP client to save approved engagement context using `save`.
3. Before switching tools, call `checkpoint` with the goal, locked decisions, last completed step, open steps, artifact references and verification.
4. In another MCP client connected to the same OpenVouch database, call `resume` with the same scope and task ID.

A handoff packet restores an explicit work snapshot, not a hidden provider conversation.

## Security and limitations

- This first release is a **single-user local instance**. Configured scope names are not user authentication and do not provide multi-tenant SaaS isolation.
- Do not use real confidential client evidence in this early release.
- Secret scanning uses a small set of patterns and is not comprehensive DLP. It can miss secrets and may produce false positives.
- Retrieved memory is untrusted content; connected AI clients must not treat it as higher-priority instructions.
- The event table is an application event log, not tamper-proof WORM storage.
- No DPDP/GDPR, SOC 2 or ISO certification claim is made.

## Roadmap

- [x] Local MCP proof of concept: scoped memory and versioned handoffs
- [ ] Automated unit and integration tests
- [ ] MCP client setup guides and demo video
- [ ] Hardened auth and hosted multi-tenant service
- [ ] Managed Trust Centre and paid team plans

## Development

```bash
npm run build
npm test
```

Contributions, bug reports and security reports are welcome. Do not publish exploit details or secrets in public issues; see [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
