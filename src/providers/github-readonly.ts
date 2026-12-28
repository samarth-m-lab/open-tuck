/**
 * Strictly read-only GitHub signal fetcher for Master Tuck (Operation Magenta).
 *
 * Lives under src/providers/ to preserve Open Tuck's single outbound network
 * boundary tested in test/architecture.test.ts.
 *
 * Security & cost rules:
 * - Never runs unless OPENTUCK_MASTER_TUCK=1 and caller explicitly supplies owner/repo.
 * - Pinned to https://api.github.com (GET requests only; zero mutations).
 * - Uses existing GITHUB_TOKEN / GH_TOKEN env var when set; works anonymously
 *   within GitHub's free public rate limit otherwise.
 * - Strict 5s timeout; never throws on network/rate-limit errors.
 */
const GITHUB_API_BASE = "https://api.github.com";
const REPO_PATTERN = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const FETCH_TIMEOUT_MS = 5000;

export type GitHubRepoSignals = {
  status: "ok" | "not_configured" | "error";
  repo: string | null;
  checked_at: string;
  authenticated: boolean;
  open_prs: Array<{ number: number; title: string; url: string; draft: boolean; updated_at: string }>;
  open_issues: Array<{ number: number; title: string; url: string; updated_at: string }>;
  latest_workflow_runs: Array<{
    name: string;
    status: string;
    conclusion: string | null;
    branch: string;
    url: string;
    updated_at: string;
  }>;
  error?: string;
};

type FetchLike = typeof fetch;

export function isValidGitHubRepoSlug(repo: string | null | undefined): repo is string {
  if (!repo) return false;
  const trimmed = repo.trim();
  if (!REPO_PATTERN.test(trimmed)) return false;
  if (trimmed.includes("..")) return false;
  return true;
}

async function getJson(
  path: string,
  token: string | null,
  fetchFn: FetchLike
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; message: string }> {
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "user-agent": "opentuck-master-tuck-readonly/0.1.0"
  };
  if (token) headers.authorization = `Bearer ${token}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetchFn(`${GITHUB_API_BASE}${path}`, {
      method: "GET",
      headers,
      signal: controller.signal
    });
    if (!res.ok) {
      return { ok: false, status: res.status, message: `GitHub API returned HTTP ${res.status}.` };
    }
    const data = await res.json();
    return { ok: true, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return { ok: false, status: 0, message: msg };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchGitHubReadOnlySignals(
  rawRepo: string | undefined | null,
  opts?: { token?: string | null; fetchFn?: FetchLike }
): Promise<GitHubRepoSignals> {
  const checkedAt = new Date().toISOString();
  const repo = rawRepo?.trim() || process.env.OPENTUCK_MASTER_TUCK_GITHUB_REPO?.trim() || "";
  if (!repo) {
    return {
      status: "not_configured",
      repo: null,
      checked_at: checkedAt,
      authenticated: false,
      open_prs: [],
      open_issues: [],
      latest_workflow_runs: []
    };
  }
  if (!isValidGitHubRepoSlug(repo)) {
    return {
      status: "error",
      repo,
      checked_at: checkedAt,
      authenticated: false,
      open_prs: [],
      open_issues: [],
      latest_workflow_runs: [],
      error: "Invalid GitHub repository format. Expected owner/repo."
    };
  }

  const token = (opts?.token ?? process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN ?? "").trim() || null;
  const fetchFn = opts?.fetchFn ?? fetch;
  const encodedRepo = repo.split("/").map(encodeURIComponent).join("/");

  const [prsRes, issuesRes, runsRes] = await Promise.all([
    getJson(`/repos/${encodedRepo}/pulls?state=open&per_page=10&sort=updated`, token, fetchFn),
    getJson(`/repos/${encodedRepo}/issues?state=open&per_page=15&sort=updated`, token, fetchFn),
    getJson(`/repos/${encodedRepo}/actions/runs?per_page=5`, token, fetchFn)
  ]);

  if (!prsRes.ok && !issuesRes.ok && !runsRes.ok) {
    return {
      status: "error",
      repo,
      checked_at: checkedAt,
      authenticated: Boolean(token),
      open_prs: [],
      open_issues: [],
      latest_workflow_runs: [],
      error: prsRes.message
    };
  }

  const openPrs =
    prsRes.ok && Array.isArray(prsRes.data)
      ? prsRes.data.slice(0, 10).map((item: Record<string, unknown>) => ({
          number: Number(item.number ?? 0),
          title: String(item.title ?? ""),
          url: String(item.html_url ?? ""),
          draft: Boolean(item.draft),
          updated_at: String(item.updated_at ?? "")
        }))
      : [];

  // GitHub's /issues endpoint includes pull requests; exclude items with pull_request key.
  const openIssues =
    issuesRes.ok && Array.isArray(issuesRes.data)
      ? issuesRes.data
          .filter((item: Record<string, unknown>) => !item.pull_request)
          .slice(0, 10)
          .map((item: Record<string, unknown>) => ({
            number: Number(item.number ?? 0),
            title: String(item.title ?? ""),
            url: String(item.html_url ?? ""),
            updated_at: String(item.updated_at ?? "")
          }))
      : [];

  const runsPayload =
    runsRes.ok && runsRes.data && typeof runsRes.data === "object"
      ? (runsRes.data as { workflow_runs?: Array<Record<string, unknown>> })
      : {};
  const latestRuns = Array.isArray(runsPayload.workflow_runs)
    ? runsPayload.workflow_runs.slice(0, 5).map(run => ({
        name: String(run.name ?? "workflow"),
        status: String(run.status ?? "unknown"),
        conclusion: run.conclusion == null ? null : String(run.conclusion),
        branch: String(run.head_branch ?? ""),
        url: String(run.html_url ?? ""),
        updated_at: String(run.updated_at ?? "")
      }))
    : [];

  const partialErrors = [prsRes, issuesRes, runsRes].filter(r => !r.ok).map(r => r.message);

  return {
    status: "ok",
    repo,
    checked_at: checkedAt,
    authenticated: Boolean(token),
    open_prs: openPrs,
    open_issues: openIssues,
    latest_workflow_runs: latestRuns,
    ...(partialErrors.length ? { error: partialErrors.join(" ") } : {})
  };
}
