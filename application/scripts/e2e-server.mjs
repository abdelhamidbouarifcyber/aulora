// Construit et démarre Aulora en MODE DÉMO pour les tests de bout en bout (Playwright).
// Multi-plateforme (Windows, macOS, Linux) : pas besoin de cross-env.
import { spawnSync, spawn } from "node:child_process";

const env = { ...process.env, NEXT_PUBLIC_AULORA_BACKEND: "demo", AULORA_DIST_DIR: ".next-e2e", NEXT_TELEMETRY_DISABLED: "1" };
const port = process.env.E2E_PORT || "3100";
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

if (!process.env.E2E_SKIP_BUILD) {
  const build = spawnSync(npx, ["next", "build"], { stdio: "inherit", env, shell: process.platform === "win32" });
  if (build.status !== 0) process.exit(build.status ?? 1);
}
const server = spawn(npx, ["next", "start", "-p", port], { stdio: "inherit", env, shell: process.platform === "win32" });
const stop = () => server.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", (code) => process.exit(code ?? 0));
