import type { Store } from "./store.js";

/**
 * Operation Magenta — Master Tuck internal founder preview foundation.
 *
 * Strictly isolated behind OPENTUCK_MASTER_TUCK=1.
 * Disabled by default and never exposed in the standard Open Tuck v0.1 UI.
 * Computes a read-only portfolio summary strictly from real SQLite records.
 */
export function isMasterTuckEnabled(): boolean {
  return process.env.OPENTUCK_MASTER_TUCK === "1";
}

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
  total_open_steps: number;
  total_blocked_events: number;
  boundary_note: string;
};

export function buildMasterTuckSummary(store: Store): MasterTuckPortfolioSummary {
  const scopes = store.listScopes();
  const chain = store.verifyAuditChain();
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
    const pendingTasks = tasks
      .filter(t => t.open_steps.length > 0 || (t.verification && t.verification !== "passed"))
      .map(t => ({
        task_id: t.task_id,
        latest_version: t.latest_version,
        goal: t.goal,
        open_steps: t.open_steps,
        lease_owner: t.lease?.active_client ?? null,
        lease_active: t.lease?.active ?? false
      }));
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
    total_open_steps: totalOpenSteps,
    total_blocked_events: totalBlockedEvents,
    boundary_note:
      "Read-only internal founder preview built from local Open Tuck SQLite records only. Does not inspect external tools or automate spending/publishing."
  };
}
