import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultPolicy,
  detectPayload,
  dispatchThroughPolicyEngine,
  scanText,
  type AuditDispatchEvent
} from "../src/policy.js";

const base = {
  prompt: "Summarise the project update.",
  scopeId: "client-a",
  destination: { id: "mock-cloud", name: "Mock Cloud", type: "cloud" as const },
  policy: defaultPolicy("cloud")
};

test("detects email, phone, secret and PAN-like identifiers", () => {
  const detections = detectPayload(
    "Contact jane@example.com or +1 415 555 0123. PAN ABCDE1234F. api_key=abcdefghijklmnopqrstuvwxyz123456"
  );
  assert.ok(detections.some(d => d.category === "email_address"));
  assert.ok(detections.some(d => d.category === "phone_number"));
  assert.ok(detections.some(d => d.category === "financial_id"));
  assert.ok(detections.some(d => d.category === "api_keys_secrets"));
});

test("redacts email before invoking a cloud provider", async () => {
  let sent = "";
  const result = await dispatchThroughPolicyEngine(
    { ...base, prompt: "Email jane@example.com" },
    {
      invokeProvider: async (_destination, payload) => {
        sent = payload;
        return "ok";
      }
    }
  );
  assert.equal(result.status, "SENT");
  assert.equal(result.jitTier, "tier_2_auto_handled");
  assert.match(sent, /\[REDACTED:email_address\]/);
  assert.doesNotMatch(sent, /jane@example\.com/);
});

test("blocked API key causes zero provider calls even if JIT returns send_once or mask_and_send", async () => {
  const secret = "api_key=abcdefghijklmnopqrstuvwxyz123456";
  for (const jitChoice of ["send_once", "mask_and_send"] as const) {
    let calls = 0;
    let jitCalls = 0;
    const audited: AuditDispatchEvent[] = [];
    const result = await dispatchThroughPolicyEngine(
      { ...base, prompt: `Deploy with ${secret}` },
      {
        requestJit: async () => {
          jitCalls++;
          return jitChoice;
        },
        appendAudit: event => {
          audited.push(event);
        },
        invokeProvider: async () => {
          calls++;
          return "should not happen";
        }
      }
    );
    assert.equal(result.status, "BLOCKED");
    assert.equal(calls, 0);
    assert.equal(jitCalls, 0);
    assert.equal(audited.length, 1);
    assert.equal(audited[0].decision, "blocked");
    // Raw blocked secret must never appear in audit events or returned DispatchResult.
    assert.doesNotMatch(JSON.stringify(audited[0]), /abcdefghijklmnopqrstuvwxyz123456/);
    assert.doesNotMatch(JSON.stringify(result), /abcdefghijklmnopqrstuvwxyz123456/);
  }
});

test("Ask pauses before dispatch when no JIT decision is supplied", async () => {
  const result = await dispatchThroughPolicyEngine(
    {
      ...base,
      prompt: "My PAN is ABCDE1234F",
      policy: { ...defaultPolicy("cloud"), financial_id: "ASK" }
    },
    { invokeProvider: async () => "should not happen" }
  );
  assert.equal(result.status, "JIT_REQUIRED");
  assert.equal(result.tier, 3);
});

test("scanner failure fails closed and never invokes provider", async () => {
  let calls = 0;
  const audited: AuditDispatchEvent[] = [];
  const result = await dispatchThroughPolicyEngine(base, {
    scan: () => {
      throw new Error("scanner unavailable");
    },
    appendAudit: event => {
      audited.push(event);
    },
    invokeProvider: async () => {
      calls++;
      return "should not happen";
    }
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(calls, 0);
  assert.equal(audited[0]?.decision, "scanner_error_blocked");
});

test("invalid scanner return value fails closed", async () => {
  let calls = 0;
  const result = await dispatchThroughPolicyEngine(base, {
    scan: () => null as unknown as ReturnType<typeof detectPayload>,
    invokeProvider: async () => {
      calls++;
      return "should not happen";
    }
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(calls, 0);
});

test("local default keeps email allowed without JIT (Tier 1 ambient)", async () => {
  let sent = "";
  const result = await dispatchThroughPolicyEngine(
    {
      ...base,
      destination: { id: "ollama", name: "Ollama", type: "local" },
      policy: defaultPolicy("local"),
      prompt: "Email jane@example.com"
    },
    {
      invokeProvider: async (_destination, payload) => {
        sent = payload;
        return "ok";
      }
    }
  );
  assert.equal(result.status, "SENT");
  assert.equal(result.jitTier, "tier_1_ambient");
  assert.match(sent, /jane@example\.com/);
});

test("scanner coverage disclaimer remains explicit", () => {
  assert.equal(scanText("ordinary context").allowed, true);
  assert.equal(scanText("-----BEGIN PRIVATE KEY-----").allowed, false);
  assert.match(scanText("ordinary context").reason, /not comprehensive DLP/i);
});

test("inspects extracted attachment text, recalled memory, and checkpoint context before dispatch", async () => {
  let calls = 0;
  const result = await dispatchThroughPolicyEngine(
    {
      ...base,
      prompt: "Review these materials",
      files: [{ name: "evidence.txt", text: "Contact jane@example.com" }],
      memories: [{ id: "m-1", content: "Customer email: jane@example.com" }],
      checkpointContext: "Follow up with ops@example.com"
    },
    {
      invokeProvider: async () => {
        calls++;
        return "ok";
      }
    }
  );
  assert.equal(result.status, "SENT");
  assert.equal(calls, 1);
  if (result.status === "SENT") {
    assert.doesNotMatch(result.outgoing, /jane@example\.com|ops@example\.com/);
    assert.equal((result.outgoing.match(/REDACTED:email_address/g) ?? []).length, 3);
  }
});

test("secret inside checkpointContext blocks dispatch with zero provider calls", async () => {
  let calls = 0;
  const ghToken = "ghp_1234567890abcdefghij1234567890";
  const result = await dispatchThroughPolicyEngine(
    {
      ...base,
      prompt: "Resume task",
      checkpointContext: `Previous output included ${ghToken}`
    },
    {
      invokeProvider: async () => {
        calls++;
        return "should not happen";
      }
    }
  );
  assert.equal(result.status, "BLOCKED");
  assert.equal(calls, 0);
  assert.doesNotMatch(JSON.stringify(result), new RegExp(ghToken));
});

test("overlapping redaction ranges are merged cleanly without leaking substrings", async () => {
  const payload = "Contact alice@example.com now";
  const result = await dispatchThroughPolicyEngine(
    { ...base, prompt: payload },
    {
      scan: text => {
        const start = text.indexOf("alice@example.com");
        return [
          {
            category: "email_address",
            label: "Email",
            match: "alice@example.com",
            confidence: "high",
            start,
            end: start + "alice@example.com".length
          },
          {
            category: "email_address",
            label: "Overlap",
            match: "example.com",
            confidence: "high",
            start: start + 6,
            end: start + "alice@example.com".length
          }
        ];
      },
      invokeProvider: async (_dest, outgoing) => outgoing
    }
  );
  assert.equal(result.status, "SENT");
  if (result.status === "SENT") {
    assert.equal(result.outgoing, "Contact [REDACTED:email_address] now");
  }
});

test("first cloud destination requires a JIT decision even without detections", async () => {
  let calls = 0;
  const result = await dispatchThroughPolicyEngine(
    { ...base, firstCloudUse: true },
    {
      invokeProvider: async () => {
        calls++;
        return "ok";
      }
    }
  );
  assert.equal(result.status, "JIT_REQUIRED");
  assert.equal(calls, 0);
});

test("detects Bearer tokens, Anthropic/Google/Slack keys, and Luhn-valid payment cards without flagging non-Luhn digits", () => {
  assert.equal(scanText("Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abcdef123456").allowed, false);
  assert.equal(scanText("sk-ant-api03-1234567890abcdefghijklmnop").allowed, false);
  assert.equal(scanText("AIzaSyD1234567890abcdefGHIJKLMN12345678").allowed, false);
  assert.equal(scanText("xoxb-123456789012-123456789012-abcdef").allowed, false);

  const luhnValid = detectPayload("Card: 4111 1111 1111 1111");
  assert.ok(luhnValid.some(d => d.category === "financial_id" && d.confidence === "high"));

  const luhnInvalid = detectPayload("Ref: 4111 1111 1111 1112");
  assert.ok(!luhnInvalid.some(d => d.label.includes("Luhn")));
});
