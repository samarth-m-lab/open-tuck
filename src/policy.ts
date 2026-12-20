export type ScanResult = { allowed: boolean; reason: string };

const SECRET_PATTERNS: Array<[string, RegExp]> = [
  ["private key material", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["common API key assignment", /(?:api[_-]?key|secret|token)\s*[:=]\s*["']?[A-Za-z0-9_\-]{24,}/i]
];

export function scanText(value: string): ScanResult {
  for (const [label, pattern] of SECRET_PATTERNS) {
    if (pattern.test(value)) return { allowed: false, reason: `Potential ${label} detected; content was not stored or returned.` };
  }
  return { allowed: true, reason: "No supported secret pattern detected. This scan is not comprehensive DLP." };
}
