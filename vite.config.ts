import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { offlinePlugin } from "./offlinePlugin.ts";

export default defineConfig({
  plugins: [react(), offlinePlugin()],
  // The page looks for its files next to itself, not at the top of the site. So one
  // build works both at the root and in a folder, such as /komanda/ on GitHub Pages.
  base: "./",
  build: {
    // The oldest browsers we support: decision 17 in docs/architecture.md.
    // This rewrites newer syntax for them. It does not add functions that a
    // browser lacks, so check those before using a very new one.
    target: ["ios16.0", "chrome111"],
  },
  test: {
    // The tests in e2e/ belong to Playwright.
    include: [
      "src/**/*.test.ts",
      "release/**/*.test.ts",
      "server/test/**/*.test.ts",
    ],
  },
});
