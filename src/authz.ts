/**
 * Request identity and project-scope authorisation primitives.
 *
 * This module does not authenticate credentials. Remote transports must pass a
 * Principal created from a verified identity/token; never build one from
 * caller-supplied request fields. The current localhost server uses a
 * process-local principal because its listener is restricted to loopback.
 */
export type Principal = {
  subject: string;
  kind: "local" | "user" | "service";
  scopeIds: readonly string[];
};

export class AuthenticationRequiredError extends Error {
  readonly statusCode = 401;

  constructor(message = "Authentication required.") {
    super(message);
    this.name = "AuthenticationRequiredError";
  }
}

export class ScopeAccessDeniedError extends Error {
  readonly statusCode = 403;

  constructor(message = "Access denied: scope is not available to this principal.") {
    super(message);
    this.name = "ScopeAccessDeniedError";
  }
}

/**
 * Creates the trusted process identity used only by the loopback-only local
 * workspace. This must never be reused as a remote-user authentication path.
 */
export function createLocalPrincipal(scopeIds: readonly string[]): Principal {
  return {
    subject: "local-process",
    kind: "local",
    scopeIds: [...new Set(scopeIds.filter(scope => typeof scope === "string" && scope.length > 0))]
  };
}

export function requirePrincipal(principal: Principal | null | undefined): Principal {
  if (
    !principal ||
    typeof principal.subject !== "string" ||
    principal.subject.trim().length === 0 ||
    !Array.isArray(principal.scopeIds) ||
    !principal.scopeIds.every(scopeId => typeof scopeId === "string" && scopeId.length > 0)
  ) {
    throw new AuthenticationRequiredError();
  }
  return principal;
}

/**
 * A requested scope is a resource selector, never proof of authority.
 * The caller must supply a Principal produced by a trusted authentication
 * boundary or by createLocalPrincipal inside the loopback-only process.
 */
export function assertScopeAccess(
  principal: Principal | null | undefined,
  requestedScopeId: string
): asserts principal is Principal {
  const authenticated = requirePrincipal(principal);
  if (!requestedScopeId || !authenticated.scopeIds.includes(requestedScopeId)) {
    throw new ScopeAccessDeniedError();
  }
}
