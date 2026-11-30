import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  timeout: 30000,
  use: { baseURL: "http://127.0.0.1:5174/TFT_practice/", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1500, height: 1000 } } },
    { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
  webServer: { command: "pnpm run dev --host 127.0.0.1 --port 5174 --strictPort", url: "http://127.0.0.1:5174/TFT_practice/", reuseExistingServer: false },
})
