import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const repoRoot = resolve(process.cwd());
const workDir = mkdtempSync(join(tmpdir(), "opentuck-pack-smoke-"));

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });
}

try {
  console.log("[smoke-pack] Packing tarball from", repoRoot);
  const packOut = run("npm", ["pack", "--pack-destination", workDir], { cwd: repoRoot });
  const tgzName = packOut.trim().split(/\r?\n/).pop();
  if (!tgzName || !tgzName.endsWith(".tgz")) {
    throw new Error(`Unexpected npm pack output: ${packOut}`);
  }
  const tgzPath = join(workDir, tgzName);
  console.log("[smoke-pack] Created tarball:", tgzName);

  const installDir = join(workDir, "clean-app");
  execFileSync("node", ["-e", `require("fs").mkdirSync(${JSON.stringify(installDir)}, { recursive: true })`]);
  // Explicit allowScripts ensures npm 12+ builds better-sqlite3 native bindings cleanly.
  writeFileSync(
    join(installDir, "package.json"),
    JSON.stringify(
      {
        name: "opentuck-smoke-app",
        version: "1.0.0",
        private: true,
        allowScripts: { "better-sqlite3": true }
      },
      null,
      2
    )
  );
  run("npm", ["install", "--no-audit", "--no-fund", tgzPath], { cwd: installDir });

  const binPath = join(installDir, "node_modules", ".bin", process.platform === "win32" ? "opentuck.cmd" : "opentuck");
  const helpOut = run(binPath, ["--help"], { cwd: installDir, shell: process.platform === "win32" });
  if (!helpOut.includes("Open Tuck")) {
    throw new Error(`Expected help text to include Open Tuck, got: ${helpOut}`);
  }
  const verOut = run(binPath, ["--version"], { cwd: installDir, shell: process.platform === "win32" }).trim();
  if (!verOut) {
    throw new Error("Expected non-empty --version output");
  }

  const dbPath = join(workDir, "smoke.db");
  const doctorOut = run(binPath, ["doctor", "--json"], {
    cwd: installDir,
    shell: process.platform === "win32",
    env: { ...process.env, OPENTUCK_DB: dbPath, OPENTUCK_SCOPES: "smoke-project" }
  });
  const doctor = JSON.parse(doctorOut);
  if (!doctor.healthy) {
    throw new Error(`Expected doctor healthy=true, got: ${doctorOut}`);
  }

  console.log(`[smoke-pack] PASS: ${tgzName}, version=${verOut}, doctor healthy=true`);
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
