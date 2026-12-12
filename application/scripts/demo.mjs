// Lance Aulora en mode démonstration (données dans le navigateur, sans Firebase).
// Usage : npm run demo  puis ouvrir http://localhost:3000
import { spawn } from "node:child_process";

const env = { ...process.env, NEXT_PUBLIC_AULORA_BACKEND: "demo", AULORA_DIST_DIR: ".next-demo" };
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const child = spawn(npx, ["next", "dev", "-p", process.env.PORT || "3000"], { stdio: "inherit", env, shell: process.platform === "win32" });
child.on("exit", (code) => process.exit(code ?? 0));
