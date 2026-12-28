import type { Store } from "./store.js";
import type { GitHubRepoSignals } from "./providers/github-readonly.js";
import type { NotionWorkspaceSignals } from "./providers/notion-readonly.js";
import { listProviders } from "./providers/registry.js";

/**
 * Operation Magenta: Master Tuck internal founder preview (Phase 3).
 *
 * Strictly isolated behind OPENTUCK_MASTER_TUCK=1.
 * Disabled by default and never exposed in the standard Open Tuck v0.1 UI.
 * Builds a concise, zero-additional-cost executive briefing from real SQLite
 * records, provider configuration posture, and optional read-only GitHub/Notion signals.
 */
export function isMasterTuckEnabled(): boolean {
  return process.env.OPENTUCK_MASTER_TUCK === "1";
}

export type MasterTuckPriority = "high" | "medium" | "normal";

export type MasterTuckDecisionItem = {
  rank: number;
  priority: MasterTuckPriority;
  estimated_minutes: number;
  scheduled_today: boolean;
  scope_id: string;
  project_name: string;
  kind: "quarantined_memory" | "active_lease" | "open_task" | "github_pr" | "github_ci_failure" | "github_issue";
  title: string;
  detail: string;
  rationale: string;
  consequence_of_inaction: string;
  suggested_action: string;
  source_ref: string;
};

export type MasterTuckCostPosture = {
  zero_additional_cost_first: true;
  local_providers_ready: string[];
  cloud_providers_configured: string[];
  cloud_providers_unconfigured: string[];
  note: string;
};

export type MasterTuckPortfolioSummary = {
  generated_at: string;
  mode: "internal_founder_preview";
  audit_chain_valid: boolean;
  decision_window_minutes: number;
  scheduled_minutes_total: number;
  projects: Array<{
    scope_id: string;
    name: string;
    active_memories: number;
    quarantined_memories: number;
    total_tasks: number;
    open_steps_count: number;
    blocked_or_conflict_events: number;
    pending_tasks: Array<{
      task_id: string;
      latest_version: number;
      goal: string;
      open_steps: string[];
      lease_owner: string | null;
      lease_active: boolean;
    }>;
  }>;
  decision_queue: MasterTuckDecisionItem[];
  scheduled_today: MasterTuckDecisionItem[];
  deferred_to_next_window: MasterTuckDecisionItem[];
  cost_posture: MasterTuckCostPosture;
  github_signals: GitHubRepoSignals | null;
  notion_signals: NotionWorkspaceSignals | null;
  total_open_steps: number;
  total_blocked_events: number;
  boundary_note: string;
};

const PRIORITY_WEIGHT: Record<MasterTuckPriority, number> = {
  high: 0,
  medium: 1,
  normal: 2
};

export function clampDecisionWindow(raw: number | undefined): number {
  if (!Number.isFinite(raw)) return 120;
  return Math.max(15, Math.min(480, Math.round(raw!)));
}

function buildCostPosture(store: Store): MasterTuckCostPosture {
  const providers = listProviders(store);
  const localReady = providers
    .filter(p => p.destination_type === "local" && p.configured)
    .map(p => p.id);
  const cloudConfigured = providers
    .filter(p => p.destination_type === "cloud" && p.configured)
    .map(p => `${p.id} (${p.key_source})`);
  const cloudUnconfigured = providers
    .filter(p => p.destination_type === "cloud" && !p.configured)
    .map(p => p.id);
  return {
    zero_additional_cost_first: true,
    local_providers_ready: localReady,
    cloud_providers_configured: cloudConfigured,
    cloud_providers_unconfigured: cloudUnconfigured,
    note:
      "Prefer local/free execution before paid API calls. Open Tuck does not estimate unverified external billing totals."
  };
}

export function buildMasterTuckSummary(
  store: Store,
  options?: {
    decisionWindowMinutes?: number;
    githubSignals?: GitHubRepoSignals | null;
    notionSignals?: NotionWorkspaceSignals | null;
  }
): MasterTuckPortfolioSummary {
  const decisionWindowMinutes = clampDecisionWindow(options?.decisionWindowMinutes);
  const githubSignals = options?.githubSignals ?? null;
  const notionSignals = options?.notionSignals ?? null;
  const scopes = store.listScopes();
  const chain = store.verifyAuditChain();
  const rawQueue: Array<Omit<MasterTuckDecisionItem, "rank" | "scheduled_today">> = [];
  let totalOpenSteps = 0;
  let totalBlockedEvents = 0;

  if (!chain.valid) {
    rawQueue.push({
      priority: "high",
      estimated_minutes: 20,
      scope_id: "global",
      project_name: "Open Tuck Ledger",
      kind: "open_task",
      title: "Audit hash chain integrity check failed",
      detail: chain.reason ?? "Tampered, deleted, or reordered audit row detected.",
      rationale: "Evidence integrity is a core security invariant.",
      consequence_of_inaction: "Trust reports cannot be relied upon until the cause is investigated.",
      suggested_action: "Run `opentuck doctor` and inspect recent database writes before resuming cloud dispatch.",
      source_ref: "opentuck://ledger/verify"
    });
  }

  const projects = scopes.map(scope => {
    const tasks = store.listTasks(scope.id);
    const quarantined = store.listMemories(scope.id, { status: "quarantined", limit: 200 });
    const evidence = store.exportEvidence(scope.id);
    const blockedCount =
      (evidence.counts_by_decision.blocked ?? 0) +
      (evidence.counts_by_decision.conflict_409 ?? 0) +
      (evidence.counts_by_decision.scanner_error_blocked ?? 0);

    for (const q of quarantined) {
      rawQueue.push({
        priority: "high",
        estimated_minutes: 10,
        scope_id: scope.id,
        project_name: scope.name,
        kind: "quarantined_memory",
        title: `Review quarantined memory: ${q.title}`,
        detail: `Source: ${q.source}. Held out of active recall until approved or purged.`,
        rationale: "Quarantined notes may indicate prompt-injection text or sensitive context.",
        consequence_of_inaction: "Potentially useful context remains hidden or risky text sits unreviewed.",
        suggested_action: "Inspect in Tuck Memory & Files and either approve or delete.",
        source_ref: `opentuck://${scope.id}/memories/${q.id}`
      });
    }

    const pendingTasks = tasks
      .filter(t => t.open_steps.length > 0 || (t.verification && t.verification !== "passed"))
      .map(t => {
        if (t.lease?.active) {
          rawQueue.push({
            priority: "medium",
            estimated_minutes: 5,
            scope_id: scope.id,
            project_name: scope.name,
            kind: "active_lease",
            title: `Active lease on ${t.task_id} (v${t.latest_version})`,
            detail: `Held by ${t.lease.active_client} until ${t.lease.lease_expires_at}.`,
            rationale: "Active leases block competing checkpoints with HTTP 409.",
            consequence_of_inaction: "Other models/agents cannot checkpoint progress until the lease clears.",
            suggested_action: "Verify the owner is finished or release the lease before handing off.",
            source_ref: `opentuck://${scope.id}/tasks/${t.task_id}`
          });
        }
        if (t.open_steps.length > 0) {
          rawQueue.push({
            priority: "normal",
            estimated_minutes: Math.min(45, Math.max(15, t.open_steps.length * 10)),
            scope_id: scope.id,
            project_name: scope.name,
            kind: "open_task",
            title: `${t.task_id}: ${t.goal}`,
            detail: `Open steps (${t.open_steps.length}): ${t.open_steps.slice(0, 3).join("; ")}`,
            rationale: "Tracked continuity work with remaining open steps.",
            consequence_of_inaction: "Task stays parked without advancing delivery.",
            suggested_action: "Resume checkpoint in the selected coding agent or model.",
            source_ref: `opentuck://${scope.id}/tasks/${t.task_id}`
          });
        }
        return {
          task_id: t.task_id,
          latest_version: t.latest_version,
          goal: t.goal,
          open_steps: t.open_steps,
          lease_owner: t.lease?.active_client ?? null,
          lease_active: t.lease?.active ?? false
        };
      });

    const openStepsCount = tasks.reduce((acc, t) => acc + t.open_steps.length, 0);
    totalOpenSteps += openStepsCount;
    totalBlockedEvents += blockedCount;

    return {
      scope_id: scope.id,
      name: scope.name,
      active_memories: scope.memory_count,
      quarantined_memories: quarantined.length,
      total_tasks: tasks.length,
      open_steps_count: openStepsCount,
      blocked_or_conflict_events: blockedCount,
      pending_tasks: pendingTasks
    };
  });

  if (githubSignals && githubSignals.status === "ok" && githubSignals.repo) {
    for (const run of githubSignals.latest_workflow_runs) {
      if (run.conclusion === "failure" || run.conclusion === "timed_out") {
        rawQueue.push({
          priority: "high",
          estimated_minutes: 15,
          scope_id: "github",
          project_name: githubSignals.repo,
          kind: "github_ci_failure",
          title: `CI failed: ${run.name} (${run.branch})`,
          detail: `Conclusion: ${run.conclusion} at ${run.updated_at}.`,
          rationale: "Failing CI blocks safe merges and signals regressions.",
          consequence_of_inaction: "Broken checks accumulate on branches or main.",
          suggested_action: "Review the failed workflow log before approving merges.",
          source_ref: run.url
        });
      }
    }
    for (const pr of githubSignals.open_prs) {
      rawQueue.push({
        priority: pr.draft ? "normal" : "medium",
        estimated_minutes: 15,
        scope_id: "github",
        project_name: githubSignals.repo,
        kind: "github_pr",
        title: `Review PR #${pr.number}: ${pr.title}`,
        detail: `${pr.draft ? "Draft" : "Ready for review"} PR updated ${pr.updated_at}.`,
        rationale: "Open PRs represent completed or in-flight work awaiting founder sign-off.",
        consequence_of_inaction: "Completed changes wait unshipped and branches drift.",
        suggested_action: "Inspect diff, checks, and preview before approving merge.",
        source_ref: pr.url
      });
    }
    for (const issue of githubSignals.open_issues) {
      rawQueue.push({
        priority: "normal",
        estimated_minutes: 10,
        scope_id: "github",
        project_name: githubSignals.repo,
        kind: "github_issue",
        title: `Issue #${issue.number}: ${issue.title}`,
        detail: `Open issue updated ${issue.updated_at}.`,
        rationale: "Tracked backlog item or founder planning decision.",
        consequence_of_inaction: "Open decision stays unprioritised.",
        suggested_action: "Decide whether to schedule, defer, or close.",
        source_ref: issue.url
      });
    }
  }

  rawQueue.sort((a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]);

  let usedMinutes = 0;
  const scheduledToday: MasterTuckDecisionItem[] = [];
  const deferredToNextWindow: MasterTuckDecisionItem[] = [];
  const decisionQueue: MasterTuckDecisionItem[] = rawQueue.map((item, idx) => {
    const fits = usedMinutes + item.estimated_minutes <= decisionWindowMinutes;
    if (fits) usedMinutes += item.estimated_minutes;
    const ranked: MasterTuckDecisionItem = {
      rank: idx + 1,
      scheduled_today: fits,
      ...item
    };
    if (fits) scheduledToday.push(ranked);
    else deferredToNextWindow.push(ranked);
    return ranked;
  });

  const connectorParts: string[] = [];
  if (githubSignals) {
    if (githubSignals.status === "ok" && githubSignals.repo) {
      connectorParts.push(`read-only GitHub (${githubSignals.repo}, GET only)`);
    } else if (githubSignals.status === "error") {
      connectorParts.push(`GitHub (${githubSignals.repo ?? "unknown"}) failed: ${githubSignals.error ?? "unknown error"}`);
    } else {
      connectorParts.push("GitHub not configured");
    }
  }
  if (notionSignals) {
    if (notionSignals.status === "ok") {
      connectorParts.push(`read-only Notion (${notionSignals.items.length} item${notionSignals.items.length === 1 ? "" : "s"})`);
    } else if (notionSignals.status === "error") {
      connectorParts.push(`Notion failed: ${notionSignals.error ?? "unknown error"}`);
    } else {
      connectorParts.push(`Notion not configured (${notionSignals.error ?? "missing token"})`);
    }
  }
  const connectorNote =
    connectorParts.length > 0
      ? `External signals: ${connectorParts.join("; ")}.`
      : "Local Open Tuck SQLite records only; no external connector queried.";

  return {
    generated_at: new Date().toISOString(),
    mode: "internal_founder_preview",
    audit_chain_valid: chain.valid,
    decision_window_minutes: decisionWindowMinutes,
    scheduled_minutes_total: usedMinutes,
    projects,
    decision_queue: decisionQueue,
    scheduled_today: scheduledToday,
    deferred_to_next_window: deferredToNextWindow,
    cost_posture: buildCostPosture(store),
    github_signals: githubSignals,
    notion_signals: notionSignals,
    total_open_steps: totalOpenSteps,
    total_blocked_events: totalBlockedEvents,
    boundary_note: `Read-only internal founder preview (Operation Magenta). ${connectorNote} Does not fetch revenue data or automate spending/publishing.`
  };
}

export function formatMasterTuckMarkdown(summary: MasterTuckPortfolioSummary): string {
  const lines: string[] = [
    "# Master Tuck Daily Briefing (Internal Founder Preview)",
    "",
    `- **Generated:** ${summary.generated_at}`,
    `- **Audit chain valid:** ${summary.audit_chain_valid ? "yes" : "NO"}`,
    `- **Decision window:** ${summary.scheduled_minutes_total} / ${summary.decision_window_minutes} min scheduled`,
    `- **Open steps across projects:** ${summary.total_open_steps}`,
    `- **Blocked / conflict events:** ${summary.total_blocked_events}`,
    "",
    `> ${summary.boundary_note}`,
    ""
  ];
  const warnings: string[] = [];
  if (summary.github_signals?.status === "error") {
    warnings.push(
      `- **GitHub (${summary.github_signals.repo ?? "unconfigured"}):** ${summary.github_signals.error ?? "request failed"} (authenticated: ${summary.github_signals.authenticated ? "yes" : "no"})`
    );
  }
  if (summary.notion_signals?.status === "error") {
    warnings.push(
      `- **Notion:** ${summary.notion_signals.error ?? "request failed"}`
    );
  }
  if (warnings.length > 0) {
    lines.push("## Connector Warnings", "", ...warnings, "");
  }
  lines.push("## Scheduled Today", "");
  if (summary.scheduled_today.length === 0) {
    lines.push("- No meaningful decisions queued right now.");
  } else {
    for (const item of summary.scheduled_today) {
      lines.push(
        `${item.rank}. **[${item.priority.toUpperCase()} · ${item.estimated_minutes}m]** ${item.title} (${item.project_name})`,
        `   - Why: ${item.rationale}`,
        `   - Action: ${item.suggested_action}`,
        `   - Source: ${item.source_ref}`
      );
    }
  }
  if (summary.deferred_to_next_window.length > 0) {
    lines.push("", "## Deferred to Next Window", "");
    for (const item of summary.deferred_to_next_window) {
      lines.push(
        `- **[${item.priority.toUpperCase()} · ${item.estimated_minutes}m]** ${item.title} (${item.project_name}) - ${item.source_ref}`
      );
    }
  }
  if (summary.notion_signals?.status === "ok" && summary.notion_signals.items.length > 0) {
    lines.push("", "## Recent Notion Context", "");
    for (const item of summary.notion_signals.items) {
      lines.push(
        `- [${item.title}](${item.url}) (${item.object}, edited ${item.last_edited_time.slice(0, 10)})`
      );
    }
  }
  lines.push(
    "",
    "## Zero-Additional-Cost Posture",
    "",
    `- Local providers ready: ${summary.cost_posture.local_providers_ready.join(", ") || "none"}`,
    `- Cloud providers configured: ${summary.cost_posture.cloud_providers_configured.join(", ") || "none"}`,
    `- Note: ${summary.cost_posture.note}`
  );
  return lines.join("\n") + "\n";
}
