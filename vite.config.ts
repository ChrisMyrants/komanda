import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  build: {
    // The oldest browsers we support: decision 17 in docs/architecture.md.
    // This rewrites newer syntax for them. It does not add functions that a
    // browser lacks, so check those before using a very new one.
    target: ["ios16.0", "chrome111"],
  },
  test: {
    // The tests in e2e/ belong to Playwright.
    include: ["src/**/*.test.ts"],
  },
});
