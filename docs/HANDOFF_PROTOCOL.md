# Open Tuck — Cross-Chat / Cross-Agent Handoff Protocol

**Purpose:** Make every assistant and coding agent resume from the same verified project state without relying on chat history or manual copy-paste.

## Canonical storage

The GitHub repository is the canonical, version-controlled handoff source:

- `docs/HANDOFF.md` — current project-wide state and next action. Read this first in every new Open Tuck chat/agent session.
- `docs/handoffs/` — durable task-specific handoff packets, one file per substantial workstream or PR.
- `docs/DECISIONS.md` and ADRs — authoritative decisions; a handoff must link to them, not redefine them.
- PR descriptions and commits — evidence of implementation, tests and review state.

Do not use a chat transcript, Notion page, or an agent's private memory as the sole source of truth. Notion may be used as a convenient mirror, but GitHub remains canonical unless the founder explicitly changes this rule.

## Required startup procedure

Before editing:
1. Read `docs/HANDOFF.md`.
2. Read the task-specific handoff referenced there.
3. Read the relevant locked spec, ADR and implementation plan.
4. Inspect current Git branch, working tree, latest commit and open PRs.
5. Confirm that the recorded state matches the repository. If it does not, report and reconcile before editing.

## Required checkpoint format

Every substantial work session must update the relevant handoff with:

1. **Goal and acceptance criteria**
2. **Current repository state:** branch, base/head commit, PR link/status, clean/dirty working tree
3. **Authoritative decisions/specs**
4. **Completed work:** exact files and commits
5. **Verification evidence:** exact commands and actual outputs; distinguish not run, failed and passed
6. **Current blockers and unresolved questions**
7. **Next action:** one precise, executable step
8. **Safety boundaries:** what may be changed and what requires founder approval
9. **Receiving-agent instructions:** context to load and checks to perform before continuing

## Handoff rules

- A handoff is a state snapshot, not a transcript. Include decisions and evidence, not every conversational detail.
- Never claim work is complete based only on an agent's narrative; inspect repository diffs and test evidence.
- Never invent test results, commit hashes, PR URLs or deployment status.
- Preserve exact locked contracts. Any proposed change goes through a versioned ADR.
- One active workstream/PR per task handoff. Update `docs/HANDOFF.md` to point to the current active packet.
- Record what was not done as clearly as what was done.
- Do not put credentials, API keys, access tokens, private customer data or raw secrets in handoff files.
- Do not merge, publish, deploy, delete data or change production configuration without explicit founder approval.

## Model quota / interruption recovery

When an agent reaches a quota, times out or becomes unavailable:
1. Stop work at a safe boundary; do not leave uncommitted ambiguous edits.
2. Record the exact branch and commit, plus any dirty files and their purpose.
3. Update the task packet with completed/failed/not-run checks.
4. State the single next action and any commands needed.
5. The receiving agent independently inspects the repository and verifies the checkpoint before continuing.

Open Tuck's future product should automate the structured checkpoint and authorised resume workflow. Until then, this protocol is the manual operating procedure.

## Update cadence

Update the task packet after each meaningful implementation milestone and before handing work to another agent. Update `docs/HANDOFF.md` whenever the active task, branch, PR or next action changes.
