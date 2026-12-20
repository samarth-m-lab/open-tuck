import test from "node:test";
import assert from "node:assert/strict";
import { defaultPolicy, detectPayload, dispatchThroughPolicyEngine, scanText } from "../src/policy.js";

const base = {
  prompt: "Summarise the project update.",
  scopeId: "client-a",
  destination: { id: "mock-cloud", name: "Mock Cloud", type: "cloud" as const },
  policy: defaultPolicy("cloud")
};

test("detects email, phone, secret and PAN-like identifiers", () => {
  const detections = detectPayload("Contact jane@example.com or +1 415 555 0123. PAN ABCDE1234F. api_key=abcdefghijklmnopqrstuvwxyz123456");
  assert.ok(detections.some(d => d.category === "email_address"));
  assert.ok(detections.some(d => d.category === "phone_number"));
  assert.ok(detections.some(d => d.category === "financial_id"));
  assert.ok(detections.some(d => d.category === "api_keys_secrets"));
});

test("redacts email before invoking a cloud provider", async () => {
  let sent = "";
  const result = await dispatchThroughPolicyEngine({ ...base, prompt: "Email jane@example.com" }, {
    invokeProvider: async (_destination, payload) => { sent = payload; return "ok"; }
  });
  assert.equal(result.status, "SENT");
  assert.match(sent, /\[REDACTED:email_address\]/);
  assert.doesNotMatch(sent, /jane@example\.com/);
});

test("blocked API key causes zero provider calls", async () => {
  let calls = 0;
  const result = await dispatchThroughPolicyEngine({ ...base, prompt: "api_key=abcdefghijklmnopqrstuvwxyz123456" }, {
    requestJit: async () => "mask_and_send",
    invokeProvider: async () => { calls++; return "should not happen"; }
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(calls, 0);
});

test("Ask pauses before dispatch when no JIT decision is supplied", async () => {
  const result = await dispatchThroughPolicyEngine({
    ...base, prompt: "My PAN is ABCDE1234F",
    policy: { ...defaultPolicy("cloud"), financial_id: "ASK" }
  }, { invokeProvider: async () => "should not happen" });
  assert.equal(result.status, "JIT_REQUIRED");
});

test("scanner failure fails closed and never invokes provider", async () => {
  let calls = 0;
  const result = await dispatchThroughPolicyEngine(base, {
    scan: () => { throw new Error("scanner unavailable"); },
    invokeProvider: async () => { calls++; return "should not happen"; }
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(calls, 0);
});

test("local default keeps email allowed without JIT", async () => {
  let sent = "";
  const result = await dispatchThroughPolicyEngine({
    ...base, destination: { id: "ollama", name: "Ollama", type: "local" },
    policy: defaultPolicy("local"), prompt: "Email jane@example.com"
  }, { invokeProvider: async (_destination, payload) => { sent = payload; return "ok"; } });
  assert.equal(result.status, "SENT");
  assert.match(sent, /jane@example\.com/);
});

test("scanner coverage disclaimer remains explicit", () => {
  assert.equal(scanText("ordinary context").allowed, true);
  assert.equal(scanText("-----BEGIN PRIVATE KEY-----").allowed, false);
  assert.match(scanText("ordinary context").reason, /not comprehensive DLP/i);
});

test("inspects extracted attachment text and recalled memory before dispatch", async () => {
  let calls = 0;
  const result = await dispatchThroughPolicyEngine({
    ...base,
    prompt: "Review these materials",
    files: [{ name: "evidence.txt", text: "Contact jane@example.com" }],
    memories: [{ id: "m-1", content: "Customer email: jane@example.com" }]
  }, {
    invokeProvider: async () => { calls++; return "ok"; }
  });
  assert.equal(result.status, "SENT");
  assert.equal(calls, 1);
  if (result.status === "SENT") {
    assert.doesNotMatch(result.outgoing, /jane@example\.com/);
    assert.equal((result.outgoing.match(/REDACTED:email_address/g) ?? []).length, 2);
  }
});

test("first cloud destination requires a JIT decision even without detections", async () => {
  let calls = 0;
  const result = await dispatchThroughPolicyEngine({ ...base, firstCloudUse: true }, {
    invokeProvider: async () => { calls++; return "ok"; }
  });
  assert.equal(result.status, "JIT_REQUIRED");
  assert.equal(calls, 0);
});
