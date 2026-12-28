import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    // The tests in e2e/ belong to Playwright.
    include: ["src/**/*.test.ts"],
  },
});
