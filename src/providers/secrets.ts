import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Local-only AES-256-GCM envelope helper for optional UI-entered provider API keys.
 *
 * Security disclosure: on local-first installations without an OS keychain
 * integration, the symmetric key is stored beside the database in `.keystore`
 * with mode 0600. Prefer setting environment variables (OPENAI_API_KEY,
 * GEMINI_API_KEY, ANTHROPIC_API_KEY) when possible.
 */
function resolveKeystorePath(dbPath: string): string {
  return join(dirname(dbPath), ".keystore");
}

export type KeystoreInspection = {
  exists: boolean;
  path: string;
  mode: string | null;
  world_or_group_readable: boolean;
};

/** Inspect `.keystore` existence and POSIX permissions without reading key bytes. */
export function inspectKeystore(dbPath: string): KeystoreInspection {
  const keyPath = resolveKeystorePath(dbPath);
  if (!existsSync(keyPath)) {
    return { exists: false, path: keyPath, mode: null, world_or_group_readable: false };
  }
  const st = statSync(keyPath);
  const perms = st.mode & 0o777;
  const worldOrGroup = process.platform !== "win32" && (perms & 0o077) !== 0;
  return {
    exists: true,
    path: keyPath,
    mode: "0" + perms.toString(8),
    world_or_group_readable: worldOrGroup
  };
}

function getOrCreateMasterKey(dbPath: string): Buffer {
  const keyPath = resolveKeystorePath(dbPath);
  if (existsSync(keyPath)) {
    const raw = readFileSync(keyPath, "utf8").trim();
    const buf = Buffer.from(raw, "hex");
    if (buf.length === 32) return buf;
    throw new Error("Local keystore is invalid or corrupted.");
  }
  mkdirSync(dirname(keyPath), { recursive: true });
  const key = randomBytes(32);
  writeFileSync(keyPath, key.toString("hex"), { mode: 0o600, encoding: "utf8" });
  try {
    chmodSync(keyPath, 0o600);
  } catch {
    // Best effort on platforms that ignore POSIX chmod (e.g. Windows).
  }
  return key;
}

export function encryptLocalSecret(dbPath: string, plaintext: string): string {
  const key = getOrCreateMasterKey(dbPath);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptLocalSecret(dbPath: string, encoded: string): string {
  const parts = encoded.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Unsupported local secret encoding.");
  }
  const key = getOrCreateMasterKey(dbPath);
  const iv = Buffer.from(parts[1], "hex");
  const tag = Buffer.from(parts[2], "hex");
  const ciphertext = Buffer.from(parts[3], "hex");
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function maskSecretHint(secret: string): string {
  const trimmed = secret.trim();
  if (trimmed.length <= 6) return "••••";
  return `••••${trimmed.slice(-4)}`;
}
