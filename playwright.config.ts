import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4173";

export default defineConfig({
  testDir: "e2e",
  // Fail if a test.only is left in the code, instead of skipping the other tests.
  forbidOnly: true,
  use: {
    baseURL: url,
    // Each test sees what the server gives, not files that the app has stored. The tests
    // about stored files, in offline.spec.ts and folder.spec.ts, allow it again.
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "phone",
      // A touch phone in Chromium, narrowed to the smallest width we support.
      use: { ...devices["Pixel 7"], viewport: { width: 360, height: 640 } },
    },
  ],
  webServer: {
    // Tests the built app, as it will be released. It also works while
    // `npm run dev` is open, because Vite allows only one dev server per project.
    command: "npm run build && npx vite preview --port 4173 --strictPort",
    url,
  },
});
