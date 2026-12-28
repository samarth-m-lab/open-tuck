import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/**
 * Local-only AES-256-GCM envelope helper for optional UI-entered provider API keys.
 *
 * Key resolution order (environment variables like OPENAI_API_KEY / GEMINI_API_KEY
 * / ANTHROPIC_API_KEY are always preferred in registry.ts before calling this helper):
 * 1. Existing `.keystore` file beside the SQLite database (backward compatible, no data loss).
 * 2. Optional native OS keychain when OPENTUCK_KEYCHAIN != "off":
 *    - macOS: `security` (Keychain Services)
 *    - Linux: `secret-tool` (libsecret / Freedesktop Secret Service, stdin-piped)
 *    - Windows: DPAPI (`System.Security.Cryptography.ProtectedData`, CurrentUser scope,
 *      stdin-piped via PowerShell, storing only the encrypted blob in `.keystore.dpapi`)
 * 3. Fallback: `.keystore` file with mode 0600 beside the SQLite database.
 */
const KEYCHAIN_SERVICE = "dev.opentuck.keystore";
const KEYCHAIN_TIMEOUT_MS = 3000;
const WIN_DPAPI_TIMEOUT_MS = 5000;

export type KeychainBackend = "macos-keychain" | "linux-secret-tool" | "windows-dpapi" | "file-keystore";

export type KeychainAdapter = {
  platform: NodeJS.Platform;
  get(service: string, account: string): string | null;
  set(service: string, account: string, value: string): boolean;
  isAvailable(): boolean;
};

export type KeystoreInspection = {
  exists: boolean;
  path: string;
  mode: string | null;
  world_or_group_readable: boolean;
  backend: KeychainBackend;
  keychain_mode: "auto" | "off";
  keychain_available: boolean;
};

function resolveKeystorePath(dbPath: string): string {
  return join(dirname(dbPath), ".keystore");
}

function resolveDpapiBlobPath(dbPath: string): string {
  return join(dirname(dbPath), ".keystore.dpapi");
}

function resolveKeychainAccount(dbPath: string): string {
  const dirHash = createHash("sha256").update(resolve(dirname(dbPath))).digest("hex").slice(0, 16);
  return `db-${dirHash}`;
}

function resolveKeychainMode(): "auto" | "off" {
  return process.env.OPENTUCK_KEYCHAIN?.toLowerCase() === "off" ? "off" : "auto";
}

function isValidHexKey(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  return /^[0-9a-f]{64}$/i.test(trimmed);
}

function createWindowsDpapiAdapter(dbPath: string): KeychainAdapter {
  const blobPath = resolveDpapiBlobPath(dbPath);
  const psProtect =
    "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; " +
    "$plain=[Console]::In.ReadToEnd().Trim(); " +
    "$bytes=[Text.Encoding]::UTF8.GetBytes($plain); " +
    "$enc=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); " +
    "[Console]::Out.Write([Convert]::ToBase64String($enc))";
  const psUnprotect =
    "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; " +
    "$b64=[Console]::In.ReadToEnd().Trim(); " +
    "$enc=[Convert]::FromBase64String($b64); " +
    "$bytes=[Security.Cryptography.ProtectedData]::Unprotect($enc,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); " +
    "[Console]::Out.Write([Text.Encoding]::UTF8.GetString($bytes))";

  return {
    platform: "win32",
    isAvailable() {
      try {
        const out = execFileSync(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", "Add-Type -AssemblyName System.Security; 'ok'"],
          { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: WIN_DPAPI_TIMEOUT_MS }
        ).trim();
        return out === "ok";
      } catch {
        return false;
      }
    },
    get() {
      if (!existsSync(blobPath)) return null;
      try {
        const b64 = readFileSync(blobPath, "utf8").trim();
        if (!b64) return null;
        // Pass encrypted blob via stdin so key bytes never appear in argv / process lists.
        const out = execFileSync(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", psUnprotect],
          { input: b64, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"], timeout: WIN_DPAPI_TIMEOUT_MS }
        ).trim();
        return isValidHexKey(out) ? out : null;
      } catch {
        return null;
      }
    },
    set(_service, _account, value) {
      try {
        const encB64 = execFileSync(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", psProtect],
          { input: value, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"], timeout: WIN_DPAPI_TIMEOUT_MS }
        ).trim();
        if (!encB64) return false;
        mkdirSync(dirname(blobPath), { recursive: true });
        writeFileSync(blobPath, encB64, { encoding: "utf8" });
        return true;
      } catch {
        return false;
      }
    }
  };
}

function createDefaultKeychainAdapter(dbPath: string): KeychainAdapter {
  const platform = process.platform;
  if (platform === "darwin") {
    return {
      platform,
      isAvailable() {
        try {
          execFileSync("security", ["help"], {
            stdio: "ignore",
            timeout: KEYCHAIN_TIMEOUT_MS
          });
          return true;
        } catch {
          return false;
        }
      },
      get(service, account) {
        try {
          const out = execFileSync(
            "security",
            ["find-generic-password", "-s", service, "-a", account, "-w"],
            { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: KEYCHAIN_TIMEOUT_MS }
          ).trim();
          return isValidHexKey(out) ? out : null;
        } catch {
          return null;
        }
      },
      set(service, account, value) {
        try {
          execFileSync(
            "security",
            ["add-generic-password", "-U", "-s", service, "-a", account, "-w", value],
            { stdio: "ignore", timeout: KEYCHAIN_TIMEOUT_MS }
          );
          return true;
        } catch {
          return false;
        }
      }
    };
  }

  if (platform === "linux") {
    return {
      platform,
      isAvailable() {
        try {
          execFileSync("secret-tool", ["--version"], {
            stdio: "ignore",
            timeout: KEYCHAIN_TIMEOUT_MS
          });
          return Boolean(process.env.DBUS_SESSION_BUS_ADDRESS);
        } catch {
          return false;
        }
      },
      get(service, account) {
        if (!process.env.DBUS_SESSION_BUS_ADDRESS) return null;
        try {
          const out = execFileSync(
            "secret-tool",
            ["lookup", "service", service, "account", account],
            { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: KEYCHAIN_TIMEOUT_MS }
          ).trim();
          return isValidHexKey(out) ? out : null;
        } catch {
          return null;
        }
      },
      set(service, account, value) {
        if (!process.env.DBUS_SESSION_BUS_ADDRESS) return false;
        try {
          // Pass key bytes via stdin so secrets never appear in argv / process lists.
          execFileSync(
            "secret-tool",
            ["store", "--label=Open Tuck Local Keystore", "service", service, "account", account],
            {
              input: value,
              encoding: "utf8",
              stdio: ["pipe", "ignore", "ignore"],
              timeout: KEYCHAIN_TIMEOUT_MS
            }
          );
          return true;
        } catch {
          return false;
        }
      }
    };
  }

  if (platform === "win32") {
    return createWindowsDpapiAdapter(dbPath);
  }

  return {
    platform,
    isAvailable: () => false,
    get: () => null,
    set: () => false
  };
}

function backendNameForPlatform(platform: NodeJS.Platform): KeychainBackend {
  if (platform === "darwin") return "macos-keychain";
  if (platform === "linux") return "linux-secret-tool";
  if (platform === "win32") return "windows-dpapi";
  return "file-keystore";
}

/** Inspect keystore backend, existence, and POSIX permissions without reading key bytes. */
export function inspectKeystore(
  dbPath: string,
  adapter: KeychainAdapter = createDefaultKeychainAdapter(dbPath)
): KeystoreInspection {
  const keyPath = resolveKeystorePath(dbPath);
  const keychainMode = resolveKeychainMode();
  const keychainAvailable = keychainMode === "auto" && adapter.isAvailable();

  if (existsSync(keyPath)) {
    const st = statSync(keyPath);
    const perms = st.mode & 0o777;
    const worldOrGroup = process.platform !== "win32" && (perms & 0o077) !== 0;
    return {
      exists: true,
      path: keyPath,
      mode: "0" + perms.toString(8),
      world_or_group_readable: worldOrGroup,
      backend: "file-keystore",
      keychain_mode: keychainMode,
      keychain_available: keychainAvailable
    };
  }

  if (keychainAvailable) {
    const account = resolveKeychainAccount(dbPath);
    const hasKeychainEntry = Boolean(adapter.get(KEYCHAIN_SERVICE, account));
    const backend = backendNameForPlatform(adapter.platform);
    const path =
      backend === "windows-dpapi"
        ? resolveDpapiBlobPath(dbPath)
        : `keychain://${KEYCHAIN_SERVICE}/${account}`;
    return {
      exists: hasKeychainEntry,
      path,
      mode: backend === "windows-dpapi" ? "win32-dpapi" : "os-keychain",
      world_or_group_readable: false,
      backend,
      keychain_mode: keychainMode,
      keychain_available: true
    };
  }

  return {
    exists: false,
    path: keyPath,
    mode: null,
    world_or_group_readable: false,
    backend: "file-keystore",
    keychain_mode: keychainMode,
    keychain_available: false
  };
}

export function getOrCreateMasterKey(
  dbPath: string,
  adapter: KeychainAdapter = createDefaultKeychainAdapter(dbPath)
): { key: Buffer; backend: KeychainBackend } {
  const keyPath = resolveKeystorePath(dbPath);
  // 1. Preserve existing .keystore file so upgrading never orphans encrypted keys.
  if (existsSync(keyPath)) {
    const raw = readFileSync(keyPath, "utf8").trim();
    const buf = Buffer.from(raw, "hex");
    if (buf.length === 32) return { key: buf, backend: "file-keystore" };
    throw new Error("Local keystore is invalid or corrupted.");
  }

  const keychainMode = resolveKeychainMode();
  const account = resolveKeychainAccount(dbPath);
  const candidateBackend = backendNameForPlatform(adapter.platform);

  // 2. Check optional OS keychain / DPAPI when enabled and available.
  if (keychainMode === "auto" && adapter.isAvailable()) {
    const existing = adapter.get(KEYCHAIN_SERVICE, account);
    if (existing && isValidHexKey(existing)) {
      return { key: Buffer.from(existing, "hex"), backend: candidateBackend };
    }
    const generated = randomBytes(32);
    if (adapter.set(KEYCHAIN_SERVICE, account, generated.toString("hex"))) {
      return { key: generated, backend: candidateBackend };
    }
  }

  // 3. Fallback: write 0600 .keystore file beside the database.
  mkdirSync(dirname(keyPath), { recursive: true });
  const key = randomBytes(32);
  writeFileSync(keyPath, key.toString("hex"), { mode: 0o600, encoding: "utf8" });
  try {
    chmodSync(keyPath, 0o600);
  } catch {
    // Best effort on platforms that ignore POSIX chmod (e.g. Windows).
  }
  return { key, backend: "file-keystore" };
}

export function encryptLocalSecret(
  dbPath: string,
  plaintext: string,
  adapter?: KeychainAdapter
): string {
  const { key } = getOrCreateMasterKey(dbPath, adapter);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptLocalSecret(
  dbPath: string,
  encoded: string,
  adapter?: KeychainAdapter
): string {
  const parts = encoded.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Unsupported local secret encoding.");
  }
  const { key } = getOrCreateMasterKey(dbPath, adapter);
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
