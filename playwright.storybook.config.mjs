import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:6028";

export default defineConfig({
  testDir: "./tests/storybook",
  workers: 3,
  globalTimeout: 600_000,
  fullyParallel: true,
  maxFailures: 5,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "node node_modules/vite/bin/vite.js preview --port 6028 --strictPort --host 127.0.0.1 --outDir storybook-static",
    url: baseURL + "/index.json",
  },
});
