import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/pilot",
  workers: 1,
  use: {
    javaScriptEnabled: false,
    baseURL:
      process.env.PILOT_BASE_URL || "http://127.0.0.1:3125/ai-news-platform/",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : undefined,
  },
  projects: [
    {
      name: "desktop-pilot",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: "mobile-pilot",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
  webServer: process.env.PILOT_BASE_URL
    ? undefined
    : {
        command: "node tests/pilot/server.mjs",
        url: "http://127.0.0.1:3125/ai-news-platform/",
        reuseExistingServer: false,
      },
});
