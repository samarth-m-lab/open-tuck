import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const SRC_DIR = join(ROOT, "src");

function readSourceFiles(dir = SRC_DIR): Array<{ rel: string; content: string }> {
  const out: Array<{ rel: string; content: string }> = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      out.push(...readSourceFiles(full));
    } else if (entry.endsWith(".ts")) {
      out.push({ rel: relative(SRC_DIR, full).replace(/\\/g, "/"), content: readFileSync(full, "utf8") });
    }
  }
  return out;
}

test("single outbound chokepoint: external provider URLs and server fetch() live strictly in src/providers/", () => {
  const forbidden: Array<[string, RegExp]> = [
    ["Ollama endpoint", /11434|\/api\/generate|\/api\/chat/],
    ["External LLM API URL", /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/],
    ["node:https import", /from\s+["'](?:node:)?https["']/]
  ];
  for (const file of readSourceFiles()) {
    const isProviderAdapter = file.rel.startsWith("providers/");
    if (!isProviderAdapter) {
      for (const [label, pattern] of forbidden) {
        assert.doesNotMatch(
          file.content,
          pattern,
          `Forbidden direct outbound call (${label}) found in src/${file.rel}`
        );
      }
      // src/ui.ts only renders browser-side fetch('/api/...') to the local loopback server.
      if (file.rel !== "ui.ts") {
        assert.doesNotMatch(file.content, /\bfetch\s*\(/, `Direct fetch() found in src/${file.rel}`);
      }
    }
    // Only src/server.ts may import node:http to serve the localhost UI.
    if (file.rel !== "server.ts") {
      assert.doesNotMatch(
        file.content,
        /from\s+["'](?:node:)?http["']/,
        `Unexpected node:http import found in src/${file.rel}`
      );
    }
  }
});

test("MCP server and UI never call provider adapters directly; server invokes only via dispatchThroughPolicyEngine", () => {
  const indexTs = readFileSync(join(SRC_DIR, "index.ts"), "utf8");
  const uiTs = readFileSync(join(SRC_DIR, "ui.ts"), "utf8");
  const serverTs = readFileSync(join(SRC_DIR, "server.ts"), "utf8");

  assert.doesNotMatch(indexTs, /providers\/registry|invokeProviderAdapter/);
  assert.doesNotMatch(uiTs, /invokeProviderAdapter|api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/);

  // Verify invokeProviderAdapter is referenced only inside the dispatchThroughPolicyEngine block.
  const calls = [...serverTs.matchAll(/invokeProviderAdapter\s*\(/g)];
  assert.equal(calls.length, 1, "Expected exactly one invokeProviderAdapter callback wired into dispatchThroughPolicyEngine");
  assert.match(serverTs, /dispatchThroughPolicyEngine\s*\(/);
});

test("MCP server registers the exact 6 locked vouch_* tools and no destructive delete tool", () => {
  const indexTs = readFileSync(join(SRC_DIR, "index.ts"), "utf8");
  const registered = [...indexTs.matchAll(/server\.tool\(\s*"([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(registered.sort(), [
    "vouch_checkpoint",
    "vouch_flag_status",
    "vouch_list_scopes",
    "vouch_recall",
    "vouch_resume",
    "vouch_save"
  ]);
  assert.doesNotMatch(indexTs, /purgeMemory|delete_memory|purge_memory/);
});

test("runtime package and source files contain no stale OpenVouch/OPENVOUCH branding", () => {
  const files = [
    { rel: "package.json", content: readFileSync(join(ROOT, "package.json"), "utf8") },
    { rel: ".env.example", content: readFileSync(join(ROOT, ".env.example"), "utf8") },
    { rel: "LICENSE", content: readFileSync(join(ROOT, "LICENSE"), "utf8") },
    { rel: "SECURITY.md", content: readFileSync(join(ROOT, "SECURITY.md"), "utf8") },
    ...readSourceFiles()
  ];
  for (const file of files) {
    // Allow explicit legacy DB path migration detection constant in store.ts only.
    const sanitized =
      file.rel === "store.ts" ? file.content.replace(/\.openvouch/g, "") : file.content;
    assert.doesNotMatch(
      sanitized,
      /openvouch|open-vouch|OPENVOUCH_/i,
      `Stale OpenVouch reference found in ${file.rel}`
    );
  }
});

test("Vercel web demo is self-contained, SEO-complete, rebranded, and blocks GPTBot in robots.txt", () => {
  const robots = readFileSync(join(ROOT, "demo", "robots.txt"), "utf8");
  assert.match(robots, /User-agent:\s*GPTBot\s+Disallow:\s*\//i);
  assert.match(robots, /User-agent:\s*Googlebot\s+Allow:\s*\//i);
  assert.match(robots, /User-agent:\s*Bingbot\s+Allow:\s*\//i);
  assert.match(robots, /User-agent:\s*OAI-SearchBot\s+Allow:\s*\//i);
  assert.match(robots, /Sitemap:\s*https:\/\/www\.opentuck\.com\/sitemap\.xml/i);

  const sitemap = readFileSync(join(ROOT, "demo", "sitemap.xml"), "utf8");
  assert.match(sitemap, /<loc>https:\/\/www\.opentuck\.com\/<\/loc>/);

  const demoHtml = readFileSync(join(ROOT, "demo", "index.html"), "utf8");
  assert.doesNotMatch(demoHtml, /openvouch|open-vouch|OPENVOUCH_/i);
  assert.doesNotMatch(demoHtml, /<script[^>]+src="https?:/i);
  assert.doesNotMatch(demoHtml, /<link[^>]+href="https?:\/\/(?!www\.opentuck\.com)/i);
  assert.match(demoHtml, /<title>Open Tuck: Trust every context\. Continue every task\.<\/title>/);
  assert.doesNotMatch(demoHtml, /<title>[^<]*Demo[^<]*<\/title>/i);
  assert.match(demoHtml, /<link rel="canonical" href="https:\/\/www\.opentuck\.com\/"/);
  assert.match(demoHtml, /property="og:title"/);
  assert.match(demoHtml, /name="twitter:card"/);
  assert.match(demoHtml, /application\/ld\+json/);
  assert.match(demoHtml, /Trust every context\./);
  assert.equal([...demoHtml.matchAll(/name="theme-color"/gi)].length, 1, "Expected exactly one theme-color meta tag");

  const llms = readFileSync(join(ROOT, "demo", "llms.txt"), "utf8");
  assert.doesNotMatch(llms, /gymnastics/i);
  assert.match(llms, /Trust every context\. Continue every task\./);
  assert.match(llms, /\[[^\]]+\]\(https:\/\/[^)]+\)/, "Expected Markdown links in demo/llms.txt for llmstxt.org compliance");

  const registryTs = readFileSync(join(SRC_DIR, "providers", "registry.ts"), "utf8");
  assert.doesNotMatch(registryTs, /gemini-2\.0-flash/, "Default Gemini model must not use shut-down gemini-2.0-flash");

  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { homepage?: string };
  assert.equal(pkg.homepage, "https://www.opentuck.com/");
});

test("repository source, demo, tests, and docs contain zero em dash characters", () => {
  const targets = [
    ...readSourceFiles().map(f => ({ rel: "src/" + f.rel, content: f.content })),
    { rel: "demo/index.html", content: readFileSync(join(ROOT, "demo", "index.html"), "utf8") },
    { rel: "demo/llms.txt", content: readFileSync(join(ROOT, "demo", "llms.txt"), "utf8") },
    { rel: "README.md", content: readFileSync(join(ROOT, "README.md"), "utf8") },
    ...readdirSync(join(ROOT, "docs"))
      .filter(f => f.endsWith(".md"))
      .map(f => ({ rel: "docs/" + f, content: readFileSync(join(ROOT, "docs", f), "utf8") }))
  ];
  for (const t of targets) {
    assert.ok(!t.content.includes("\u2014"), `Prohibited em dash character found in ${t.rel}`);
  }
});
