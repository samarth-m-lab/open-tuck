/**
 * Strictly read-only Notion signal fetcher for Master Tuck (Operation Magenta Phase 3).
 *
 * Lives under src/providers/ to preserve Open Tuck's single outbound network
 * boundary tested in test/architecture.test.ts.
 *
 * Security & cost rules:
 * - Never runs unless OPENTUCK_MASTER_TUCK=1 and caller explicitly enables Notion.
 * - Pinned to https://api.notion.com/v1/search (read-only search; zero mutations).
 * - Uses NOTION_API_KEY or NOTION_TOKEN env var; returns `not_configured` if absent.
 * - Strict 5s timeout; never throws on network, auth, or rate-limit errors.
 */
const NOTION_API_BASE = "https://api.notion.com";
const NOTION_VERSION = "2022-06-28";
const FETCH_TIMEOUT_MS = 5000;

export type NotionPageSignal = {
  id: string;
  object: "page" | "database";
  title: string;
  url: string;
  last_edited_time: string;
};

export type NotionWorkspaceSignals = {
  status: "ok" | "not_configured" | "error";
  checked_at: string;
  query: string | null;
  items: NotionPageSignal[];
  error?: string;
};

type FetchLike = typeof fetch;

function extractTitle(item: Record<string, unknown>): string {
  // Database objects put title at top-level `title` rich text array.
  if (item.object === "database" && Array.isArray(item.title)) {
    const dbTitle = item.title
      .map(part => (part && typeof part === "object" ? String((part as Record<string, unknown>).plain_text ?? "") : ""))
      .join("")
      .trim();
    if (dbTitle) return dbTitle;
  }
  // Page objects put title inside `properties` where property.type === "title".
  if (item.properties && typeof item.properties === "object") {
    for (const prop of Object.values(item.properties as Record<string, unknown>)) {
      if (prop && typeof prop === "object" && (prop as Record<string, unknown>).type === "title") {
        const arr = (prop as Record<string, unknown>).title;
        if (Array.isArray(arr)) {
          const text = arr
            .map(part => (part && typeof part === "object" ? String((part as Record<string, unknown>).plain_text ?? "") : ""))
            .join("")
            .trim();
          if (text) return text;
        }
      }
    }
  }
  return "Untitled";
}

export async function fetchNotionReadOnlySignals(opts?: {
  query?: string | null;
  token?: string | null;
  fetchFn?: FetchLike;
  pageSize?: number;
}): Promise<NotionWorkspaceSignals> {
  const checkedAt = new Date().toISOString();
  const query = opts?.query?.trim() || null;
  const token = (opts?.token ?? process.env.NOTION_API_KEY ?? process.env.NOTION_TOKEN ?? "").trim() || null;

  if (!token) {
    return {
      status: "not_configured",
      checked_at: checkedAt,
      query,
      items: [],
      error: "NOTION_API_KEY or NOTION_TOKEN is not set."
    };
  }

  const fetchFn = opts?.fetchFn ?? fetch;
  const pageSize = Math.max(1, Math.min(20, Math.round(opts?.pageSize ?? 8)));
  const body: Record<string, unknown> = {
    page_size: pageSize,
    sort: { direction: "descending", timestamp: "last_edited_time" }
  };
  if (query) body.query = query;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetchFn(`${NOTION_API_BASE}/v1/search`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "notion-version": NOTION_VERSION,
        "content-type": "application/json"
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    if (!res.ok) {
      return {
        status: "error",
        checked_at: checkedAt,
        query,
        items: [],
        error: `Notion API returned HTTP ${res.status}.`
      };
    }
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    const items: NotionPageSignal[] = Array.isArray(data.results)
      ? data.results
          .filter(r => r && (r.object === "page" || r.object === "database"))
          .slice(0, pageSize)
          .map(r => ({
            id: String(r.id ?? ""),
            object: r.object === "database" ? "database" : "page",
            title: extractTitle(r),
            url: String(r.url ?? ""),
            last_edited_time: String(r.last_edited_time ?? "")
          }))
      : [];
    return {
      status: "ok",
      checked_at: checkedAt,
      query,
      items
    };
  } catch (err) {
    return {
      status: "error",
      checked_at: checkedAt,
      query,
      items: [],
      error: err instanceof Error ? err.message : "Network error"
    };
  } finally {
    clearTimeout(timer);
  }
}
