import { readFile } from "node:fs/promises";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vitest/config";

// Convex bundles `import mod from "x.wasm"` as a compiled WebAssembly.Module.
// Do the same in tests so Convex Auth's password hashing can run.
const wasmAsModule: Plugin = {
  name: "wasm-as-module",
  enforce: "pre",
  async load(id) {
    const file = id.split("?")[0];
    if (!file.endsWith(".wasm")) return null;
    const base64 = (await readFile(file)).toString("base64");
    return `const bytes = Uint8Array.from(atob(${JSON.stringify(base64)}), (c) => c.charCodeAt(0));
export default new WebAssembly.Module(bytes);`;
  },
};

// Unit-test config for this app. Two projects run in one command:
//   - "convex"   backend functions, run in the edge-runtime via convex-test
//   - "frontend" React components and logic, run in jsdom via Testing Library
//
// Keep tests hermetic: use convex-test and mocks instead of real deployments,
// network calls, or environment-dependent behavior.
export default defineConfig({
  resolve: {
    alias: {
      "@/convex": path.resolve(import.meta.dirname, "./convex"),
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    passWithNoTests: true,
    // Restore Vitest mocks before each test to reduce state leakage.
    restoreMocks: true,
    projects: [
      {
        extends: true,
        plugins: [wasmAsModule],
        test: {
          name: "convex",
          environment: "edge-runtime",
          include: ["convex/**/*.test.{ts,js}"],
          // Convex Auth checks token issuers against the deployment URL
          env: { CONVEX_CLOUD_URL: "https://test.convex.cloud" },
          // Let Vite transform these so the .wasm import above is handled
          server: { deps: { inline: [/@convex-dev\/auth/, /password-hash-wasm/] } },
        },
      },
      {
        extends: true,
        plugins: [react()],
        test: {
          name: "frontend",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}"],
          setupFiles: ["./src/vitest.setup.ts"],
        },
      },
    ],
  },
});
