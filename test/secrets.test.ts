import test from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  decryptLocalSecret,
  encryptLocalSecret,
  getOrCreateMasterKey,
  inspectKeystore,
  maskSecretHint,
  type KeychainAdapter
} from "../src/providers/secrets.js";

function makeMemoryAdapter(platform: NodeJS.Platform, available = true): KeychainAdapter & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    platform,
    map,
    isAvailable: () => available,
    get: (service, account) => map.get(`${service}:${account}`) ?? null,
    set: (service, account, value) => {
      if (!available) return false;
      map.set(`${service}:${account}`, value);
      return true;
    }
  };
}

test("OS keychain adapter stores and retrieves master key without creating .keystore", () => {
  const dir = mkdtempSync(join(tmpdir(), "ot-keychain-mac-"));
  const prev = process.env.OPENTUCK_KEYCHAIN;
  delete process.env.OPENTUCK_KEYCHAIN;
  try {
    const dbPath = join(dir, "opentuck.db");
    const adapter = makeMemoryAdapter("darwin", true);

    const before = inspectKeystore(dbPath, adapter);
    assert.equal(before.exists, false);
    assert.equal(before.backend, "macos-keychain");
    assert.equal(before.keychain_available, true);

    const enc = encryptLocalSecret(dbPath, "sk-test-secret-1234", adapter);
    assert.equal(existsSync(join(dir, ".keystore")), false, "Should not write .keystore when OS keychain succeeds");
    assert.equal(decryptLocalSecret(dbPath, enc, adapter), "sk-test-secret-1234");

    const after = inspectKeystore(dbPath, adapter);
    assert.equal(after.exists, true);
    assert.equal(after.backend, "macos-keychain");
    assert.equal(after.world_or_group_readable, false);
    assert.equal("key" in after, false);
  } finally {
    if (prev !== undefined) process.env.OPENTUCK_KEYCHAIN = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Linux secret-tool backend is detected and OPENTUCK_KEYCHAIN=off forces .keystore fallback", () => {
  const dir = mkdtempSync(join(tmpdir(), "ot-keychain-linux-"));
  const prev = process.env.OPENTUCK_KEYCHAIN;
  try {
    const dbPath = join(dir, "opentuck.db");
    const adapter = makeMemoryAdapter("linux", true);

    process.env.OPENTUCK_KEYCHAIN = "auto";
    const autoRes = getOrCreateMasterKey(dbPath, adapter);
    assert.equal(autoRes.backend, "linux-secret-tool");
    assert.equal(existsSync(join(dir, ".keystore")), false);

    // Turning off keychain falls back to 0600 file .keystore in a fresh dir.
    const dir2 = mkdtempSync(join(tmpdir(), "ot-keychain-off-"));
    try {
      const dbPath2 = join(dir2, "opentuck.db");
      process.env.OPENTUCK_KEYCHAIN = "off";
      const offRes = getOrCreateMasterKey(dbPath2, adapter);
      assert.equal(offRes.backend, "file-keystore");
      assert.equal(existsSync(join(dir2, ".keystore")), true);
      const info = inspectKeystore(dbPath2, adapter);
      assert.equal(info.keychain_mode, "off");
      assert.equal(info.backend, "file-keystore");
      assert.equal(info.world_or_group_readable, false);
    } finally {
      rmSync(dir2, { recursive: true, force: true });
    }
  } finally {
    if (prev === undefined) delete process.env.OPENTUCK_KEYCHAIN;
    else process.env.OPENTUCK_KEYCHAIN = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("existing .keystore file takes precedence so upgrading never orphans encrypted keys", () => {
  const dir = mkdtempSync(join(tmpdir(), "ot-keychain-legacy-"));
  const prev = process.env.OPENTUCK_KEYCHAIN;
  delete process.env.OPENTUCK_KEYCHAIN;
  try {
    const dbPath = join(dir, "opentuck.db");
    const keyPath = join(dir, ".keystore");
    const fixedHex = "a".repeat(64);
    writeFileSync(keyPath, fixedHex, { mode: 0o600, encoding: "utf8" });
    chmodSync(keyPath, 0o600);

    const adapter = makeMemoryAdapter("darwin", true);
    const res = getOrCreateMasterKey(dbPath, adapter);
    assert.equal(res.backend, "file-keystore");
    assert.equal(res.key.toString("hex"), fixedHex);
    assert.equal(adapter.map.size, 0, "Should not silently overwrite or ignore existing .keystore");

    const info = inspectKeystore(dbPath, adapter);
    assert.equal(info.exists, true);
    assert.equal(info.backend, "file-keystore");
  } finally {
    if (prev !== undefined) process.env.OPENTUCK_KEYCHAIN = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("unavailable keychain gracefully falls back to 0600 .keystore and maskSecretHint hides secrets", () => {
  const dir = mkdtempSync(join(tmpdir(), "ot-keychain-fallback-"));
  const prev = process.env.OPENTUCK_KEYCHAIN;
  delete process.env.OPENTUCK_KEYCHAIN;
  try {
    const dbPath = join(dir, "opentuck.db");
    const adapter = makeMemoryAdapter("linux", false);
    const enc = encryptLocalSecret(dbPath, "my-api-key-9876", adapter);
    assert.equal(existsSync(join(dir, ".keystore")), true);
    assert.equal(decryptLocalSecret(dbPath, enc, adapter), "my-api-key-9876");
    assert.equal(maskSecretHint("my-api-key-9876"), "••••9876");
    assert.equal(maskSecretHint("short"), "••••");
  } finally {
    if (prev !== undefined) process.env.OPENTUCK_KEYCHAIN = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Windows DPAPI adapter stores encrypted blob key without creating plain .keystore", () => {
  const dir = mkdtempSync(join(tmpdir(), "ot-keychain-win-"));
  const prev = process.env.OPENTUCK_KEYCHAIN;
  delete process.env.OPENTUCK_KEYCHAIN;
  try {
    const dbPath = join(dir, "opentuck.db");
    const adapter = makeMemoryAdapter("win32", true);

    const before = inspectKeystore(dbPath, adapter);
    assert.equal(before.exists, false);
    assert.equal(before.backend, "windows-dpapi");
    assert.equal(before.mode, "win32-dpapi");
    assert.ok(before.path.endsWith(".keystore.dpapi"));

    const enc = encryptLocalSecret(dbPath, "win-secret-4321", adapter);
    assert.equal(existsSync(join(dir, ".keystore")), false);
    assert.equal(decryptLocalSecret(dbPath, enc, adapter), "win-secret-4321");

    const after = inspectKeystore(dbPath, adapter);
    assert.equal(after.exists, true);
    assert.equal(after.backend, "windows-dpapi");
    assert.equal(after.world_or_group_readable, false);
  } finally {
    if (prev !== undefined) process.env.OPENTUCK_KEYCHAIN = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});
