import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Minimal test runner config, added specifically to cover the 1.3
// admin-guard remediation with a real (rather than purely manual) check.
// Deliberately not wired into `npm run build` / `next build` - `npm test`
// is a separate script so this can't disrupt the production build.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
