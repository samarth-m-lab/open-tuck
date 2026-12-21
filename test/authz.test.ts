import test from "node:test";
import assert from "node:assert/strict";
import {
  assertScopeAccess,
  AuthenticationRequiredError,
  createLocalPrincipal,
  ScopeAccessDeniedError
} from "../src/authz.js";

test("local principal is limited to configured scopes and removes duplicates", () => {
  const principal = createLocalPrincipal(["client-a", "client-b", "client-a"]);
  assert.deepEqual(principal.scopeIds, ["client-a", "client-b"]);
  assert.doesNotThrow(() => assertScopeAccess(principal, "client-a"));
  assert.throws(() => assertScopeAccess(principal, "client-c"), ScopeAccessDeniedError);
});

test("missing principal is rejected as unauthenticated", () => {
  assert.throws(
    () => assertScopeAccess(null, "client-a"),
    AuthenticationRequiredError
  );
});

test("caller-selected scope does not grant access", () => {
  const principal = { subject: "user-1", kind: "user" as const, scopeIds: ["client-a"] };
  assert.doesNotThrow(() => assertScopeAccess(principal, "client-a"));
  assert.throws(() => assertScopeAccess(principal, "client-b"), ScopeAccessDeniedError);
  assert.throws(() => assertScopeAccess(principal, ""), ScopeAccessDeniedError);
});

test("empty configured scope list grants no scope", () => {
  const principal = createLocalPrincipal([]);
  assert.throws(() => assertScopeAccess(principal, "client-a"), ScopeAccessDeniedError);
});

test("malformed trusted principal is rejected", () => {
  assert.throws(
    () => assertScopeAccess({ subject: " ", kind: "user", scopeIds: ["client-a"] }, "client-a"),
    AuthenticationRequiredError
  );
  assert.throws(
    () => assertScopeAccess({ subject: "user-1", kind: "user", scopeIds: [null] } as never, "client-a"),
    AuthenticationRequiredError
  );
});
