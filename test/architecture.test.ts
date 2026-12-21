import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const SRC_DIR = join(ROOT, "src");

function readSourceFiles(): Array<{ name: string; content: string }> {
  return readdirSync(SRC_DIR)
    .filter(name => name.endsWith(".ts"))
    .map(name => ({ name, content: readFileSync(join(SRC_DIR, name), "utf8") }));
}

test("single outbound chokepoint: no direct external network or LLM provider calls in src/", () => {
  const forbidden: Array<[string, RegExp]> = [
    ["Ollama endpoint", /11434|\/api\/generate|\/api\/chat/],
    ["External LLM API URL", /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/],
    ["node:https import", /from\s+["'](?:node:)?https["']/]
  ];
  for (const file of readSourceFiles()) {
    for (const [label, pattern] of forbidden) {
      assert.doesNotMatch(
        file.content,
        pattern,
        `Forbidden direct outbound call (${label}) found in src/${file.name}`
      );
    }
    // src/ui.ts only renders browser-side fetch('/api/...') to the local loopback server.
    if (file.name !== "ui.ts") {
      assert.doesNotMatch(file.content, /\bfetch\s*\(/, `Direct fetch() found in src/${file.name}`);
    }
    // Only src/server.ts may import node:http to serve the localhost UI.
    if (file.name !== "server.ts") {
      assert.doesNotMatch(
        file.content,
        /from\s+["'](?:node:)?http["']/,
        `Unexpected node:http import found in src/${file.name}`
      );
    }
  }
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
    { name: "package.json", content: readFileSync(join(ROOT, "package.json"), "utf8") },
    { name: ".env.example", content: readFileSync(join(ROOT, ".env.example"), "utf8") },
    { name: "LICENSE", content: readFileSync(join(ROOT, "LICENSE"), "utf8") },
    { name: "SECURITY.md", content: readFileSync(join(ROOT, "SECURITY.md"), "utf8") },
    ...readSourceFiles()
  ];
  for (const file of files) {
    assert.doesNotMatch(
      file.content,
      /openvouch|open-vouch|OPENVOUCH_/i,
      `Stale OpenVouch reference found in ${file.name}`
    );
  }
});

test("Vercel web demo is self-contained, rebranded, and blocks GPTBot in robots.txt", () => {
  const robots = readFileSync(join(ROOT, "demo", "robots.txt"), "utf8");
  assert.match(robots, /User-agent:\s*GPTBot\s+Disallow:\s*\//i);
  assert.match(robots, /User-agent:\s*Googlebot\s+Allow:\s*\//i);
  assert.match(robots, /User-agent:\s*Bingbot\s+Allow:\s*\//i);
  assert.match(robots, /User-agent:\s*OAI-SearchBot\s+Allow:\s*\//i);

  const demoHtml = readFileSync(join(ROOT, "demo", "index.html"), "utf8");
  assert.doesNotMatch(demoHtml, /openvouch|open-vouch|OPENVOUCH_/i);
  assert.doesNotMatch(demoHtml, /<script[^>]+src="https?:/i);
  assert.doesNotMatch(demoHtml, /<link[^>]+href="https?:/i);
});
