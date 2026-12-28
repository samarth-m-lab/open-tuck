/**
 * Isolated demonstration of Open Tuck's human-relayed 3-agent collaboration workflow.
 * Uses a temporary SQLite database that is deleted after printing - never touches real data.
 *
 * NOTE: All ChatGPT / Gemini replies below are illustrative DEMO FIXTURES showing
 * the manual-relay data flow, NOT live messages fetched from those services.
 *
 * Run: npm run build && node scripts/demo-collab.mjs
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../dist/store.js";
import {
  buildCollabBriefMarkdown,
  parseAgentResponseInput,
  summarizeCollabEntries
} from "../dist/collab.js";

const dir = mkdtempSync(join(tmpdir(), "opentuck-collab-demo-"));
const dbPath = join(dir, "demo.db");
const scopeId = "demo-sandbox";
const taskId = "sample-export-boundary-note";

try {
  const store = new Store(dbPath, [scopeId]);

  // Existing Tuck Memory provides reusable project context.
  store.save(
    scopeId,
    "Honesty boundary contract",
    "Evidence reports must state clearly that activity outside Open Tuck is not covered.",
    "founder-spec"
  );

  // 1. Founder defines shared task record.
  store.addCollabEntry({
    scope_id: scopeId,
    task_id: taskId,
    kind: "task_spec",
    role: "founder",
    agent_name: "Founder",
    relay_mode: "local_ui",
    status: "active",
    payload: {
      objective: "Add a clear one-line coverage boundary note to exported collaboration briefs.",
      context_notes: "Demo fixture: mirrors Open Tuck's local-first honesty standard.",
      constraints: [
        "Do not alter the locked 6-tool MCP contract",
        "No paid API keys or network calls",
        "Reuse existing Tuck Continuity checkpoints"
      ],
      acceptance_criteria: [
        "Brief explicitly labels manual human-relayed replies",
        "Proposed suggestions stay separate from founder-approved decisions",
        "Disagreements remain visible until founder resolves them"
      ]
    }
  });

  // 2. ChatGPT architecture proposal (DEMO FIXTURE, manually relayed).
  const chatgptReply = parseAgentResponseInput(`
Agent: ChatGPT
Role: architect
Summary: [DEMO FIXTURE] Store collaboration entries in one append-only SQLite table alongside handoff_packets.
Proposal: Add src/collab.ts and three local REST endpoints without changing the 6 MCP tools.
Risks: Expanding handoff_packets could break existing checkpoint callers.
Disagreements: none
Artifacts: src/collab.ts, src/store.ts, src/server.ts
Verification: Unit tests for immutability, secret blocking, and brief formatting.
`);
  const chatgptEntry = store.addCollabEntry({
    scope_id: scopeId,
    task_id: taskId,
    kind: "agent_response",
    role: "chatgpt",
    agent_name: "ChatGPT (demo fixture)",
    relay_mode: "manual_relay",
    status: "proposed",
    payload: chatgptReply
  });

  // 3. Gemini independent review + explicit disagreement (DEMO FIXTURE, manually relayed).
  const geminiReply = parseAgentResponseInput(`
Agent: Gemini
Role: reviewer
Summary: [DEMO FIXTURE] Agree with keeping MCP unchanged; warn about prompt-injection text in pasted replies.
Proposal: Run scanForPromptInjection on pasted replies and quarantine suspicious text before including in the brief.
Risks: Pasted external text could contain prompt-injection directives targeting the next model.
Disagreements: Prefer quarantining pasted replies over storing them straight into active context.
Artifacts: src/server.ts, test/collab.test.ts
Verification: Verify injected reply is quarantined and excluded from active brief proposals.
`);
  store.addCollabEntry({
    scope_id: scopeId,
    task_id: taskId,
    kind: "agent_response",
    role: "gemini",
    agent_name: "Gemini (demo fixture)",
    relay_mode: "manual_relay",
    status: "proposed",
    payload: geminiReply
  });

  const disagreement = store.addCollabEntry({
    scope_id: scopeId,
    task_id: taskId,
    kind: "disagreement",
    role: "gemini",
    agent_name: "Gemini (demo fixture)",
    relay_mode: "manual_relay",
    status: "open",
    payload: {
      topic: "How to handle pasted replies with prompt-injection indicators",
      positions: [
        "Option A: Include verbatim with a warning label",
        "Option B: Save as quarantined and exclude from active brief"
      ],
      impact: "Controls whether untrusted pasted instructions enter future agent briefs."
    }
  });

  // 4. Founder explicitly approves ChatGPT proposal and resolves disagreement with rationale.
  store.addCollabEntry({
    scope_id: scopeId,
    task_id: taskId,
    kind: "founder_decision",
    role: "founder",
    agent_name: "Founder",
    relay_mode: "local_ui",
    status: "approved",
    ref_id: chatgptEntry.id,
    payload: {
      decision: "approved",
      summary: "Proceed with minimal append-only collab_entries table (Approach A).",
      rationale: "Keeps MCP contract untouched and reuses existing SQLite/Shield infrastructure."
    }
  });

  store.addCollabEntry({
    scope_id: scopeId,
    task_id: taskId,
    kind: "founder_decision",
    role: "founder",
    agent_name: "Founder",
    relay_mode: "local_ui",
    status: "resolved_by_founder",
    ref_id: disagreement.id,
    payload: {
      decision: "resolved_by_founder",
      summary: "Quarantine pasted replies matching injection indicators.",
      rationale: "Matches Tuck Shield's existing memory quarantine pattern; safer default."
    }
  });

  // 5. Antigravity records execution evidence + versioned checkpoint.
  const checkpoint = store.checkpoint(
    {
      task_id: taskId,
      scope_id: scopeId,
      goal: "Add clear coverage boundary note to exported collaboration briefs.",
      locked_decisions: ["Append-only collab_entries table", "Quarantine injection-flagged replies"],
      last_completed: "Implemented src/collab.ts, endpoints, UI panel, and tests.",
      open_steps: ["Founder reviews PR and runs manual desktop check"],
      artifacts: ["src/collab.ts", "src/store.ts", "src/server.ts", "src/ui.ts"],
      verification: "Unit & HTTP tests passing (demo DB only)."
    },
    "antigravity",
    0
  );

  store.addCollabEntry({
    scope_id: scopeId,
    task_id: taskId,
    kind: "execution_evidence",
    role: "antigravity",
    agent_name: "Antigravity",
    relay_mode: "builder_session",
    status: "active",
    payload: {
      summary: "Implemented Approach A without altering MCP tools or adding API keys.",
      artifacts: ["src/collab.ts", "src/store.ts", "src/server.ts", "src/ui.ts", "test/collab.test.ts"],
      tests_run: "npm test (isolated demo verified)",
      pr_or_commit: "branch:feat/three-agent-workflow",
      criteria_status: {
        "Brief explicitly labels manual human-relayed replies": "met",
        "Proposed suggestions stay separate from founder-approved decisions": "met",
        "Disagreements remain visible until founder resolves them": "met"
      },
      deviations: "None; demo uses illustrative fixtures instead of live ChatGPT/Gemini calls."
    }
  });

  const entries = store.listCollabEntries(scopeId, taskId);
  const summary = summarizeCollabEntries(scopeId, taskId, entries);
  const memories = store.recall(scopeId, "honesty boundary", 5).map(m => ({
    title: m.title,
    source: m.source,
    snippet: m.content
  }));
  const brief = buildCollabBriefMarkdown({
    summary,
    checkpoint,
    contextMemories: memories
  });
  const chain = store.verifyAuditChain();

  console.log(brief);
  console.log("---");
  console.log(`Audit chain valid: ${chain.valid} (${chain.count} chained events)`);
  console.log(`Checkpoint version: v${checkpoint.version} (${checkpoint.packet_hash?.slice(0, 12)})`);
  store.close();
} finally {
  rmSync(dir, { recursive: true, force: true });
}
