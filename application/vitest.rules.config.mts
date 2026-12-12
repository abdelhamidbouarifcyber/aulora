import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests des règles Firestore : nécessitent l'émulateur Firebase (Java). Voir « npm run test:rules ».
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["tests/rules/**/*.test.ts"],
    environment: "node",
    testTimeout: 20000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
