import test from "node:test";
import assert from "node:assert/strict";
import { scanText } from "../src/policy.js";

test("allows ordinary project context", () => {
  assert.equal(scanText("Quarterly access review is pending.").allowed, true);
});

test("blocks private key material", () => {
  assert.equal(scanText("-----BEGIN PRIVATE KEY-----\nredacted").allowed, false);
});

test("blocks GitHub token-shaped strings", () => {
  assert.equal(scanText("token: ghp_123456789012345678901234567890").allowed, false);
});

test("does not claim comprehensive DLP", () => {
  assert.match(scanText("normal text").reason, /not comprehensive DLP/i);
});
