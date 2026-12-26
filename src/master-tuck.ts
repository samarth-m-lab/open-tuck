import type { Store } from "./store.js";

/**
 * Operation Magenta: Master Tuck internal founder preview foundation.
 *
 * Strictly isolated behind OPENTUCK_MASTER_TUCK=1.
 * Disabled by default and never exposed in the standard Open Tuck v0.1 UI.
 * Computes a read-only portfolio summary strictly from real SQLite records.
 */
export function isMasterTuckEnabled(): boolean {
  return process.env.OPENTUCK_MASTER_TUCK === "1";
}

export type MasterTuckDecisionItem = {
  scope_id: string;
  project_name: string;
  kind: "quarantined_memory" | "active_lease" | "open_task";
  title: string;
  detail: string;
  suggested_action: string;
};

export type MasterTuckPortfolioSummary = {
  generated_at: string;
  mode: "internal_founder_preview";
  audit_chain_valid: boolean;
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
  total_open_steps: number;
  total_blocked_events: number;
  boundary_note: string;
};

export function buildMasterTuckSummary(store: Store): MasterTuckPortfolioSummary {
  const scopes = store.listScopes();
  const chain = store.verifyAuditChain();
  const decisionQueue: MasterTuckDecisionItem[] = [];
  let totalOpenSteps = 0;
  let totalBlockedEvents = 0;

  const projects = scopes.map(scope => {
    const tasks = store.listTasks(scope.id);
    const quarantined = store.listMemories(scope.id, { status: "quarantined", limit: 200 });
    const evidence = store.exportEvidence(scope.id);
    const blockedCount =
      (evidence.counts_by_decision.blocked ?? 0) +
      (evidence.counts_by_decision.conflict_409 ?? 0) +
      (evidence.counts_by_decision.scanner_error_blocked ?? 0);

    for (const q of quarantined) {
      decisionQueue.push({
        scope_id: scope.id,
        project_name: scope.name,
        kind: "quarantined_memory",
        title: `Review quarantined memory: ${q.title}`,
        detail: `Source: ${q.source}. Held out of active recall until approved or purged.`,
        suggested_action: "Inspect in Tuck Memory & Files and either approve or delete."
      });
    }

    const pendingTasks = tasks
      .filter(t => t.open_steps.length > 0 || (t.verification && t.verification !== "passed"))
      .map(t => {
        if (t.lease?.active) {
          decisionQueue.push({
            scope_id: scope.id,
            project_name: scope.name,
            kind: "active_lease",
            title: `Active lease on ${t.task_id} (v${t.latest_version})`,
            detail: `Held by ${t.lease.active_client} until ${t.lease.lease_expires_at}.`,
            suggested_action: "Verify the owner is finished or release the lease before handing off."
          });
        }
        if (t.open_steps.length > 0) {
          decisionQueue.push({
            scope_id: scope.id,
            project_name: scope.name,
            kind: "open_task",
            title: `${t.task_id}: ${t.goal}`,
            detail: `Open steps (${t.open_steps.length}): ${t.open_steps.slice(0, 3).join("; ")}`,
            suggested_action: "Resume checkpoint in the selected coding agent or model."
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

  return {
    generated_at: new Date().toISOString(),
    mode: "internal_founder_preview",
    audit_chain_valid: chain.valid,
    projects,
    decision_queue: decisionQueue,
    total_open_steps: totalOpenSteps,
    total_blocked_events: totalBlockedEvents,
    boundary_note:
      "Read-only internal founder preview built from local Open Tuck SQLite records only. Does not inspect external tools, fetch revenue data, or automate spending/publishing."
  };
}
