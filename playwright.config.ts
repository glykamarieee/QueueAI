import { defineConfig } from "@playwright/test"

process.env.TEST_DATABASE_URL ??= "postgres://postgres:local@localhost:54340/postgres"
export default defineConfig({
  testDir: "tests/e2e", outputDir: "test-results", fullyParallel: true, workers: 4, timeout: 45_000, expect: { timeout: 10_000 },
  reporter: [["list"]],
  // Uses the installed Edge, so no browser download is needed.
  use: { channel: "msedge", baseURL: "http://localhost:3100", screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, testMatch: /(auth|organization|priority|assistant|planning|journey|desk|manage|alerts|routing|welcome|helper|app|errand|pages)\.spec/ },
  ],
  webServer: { command: "node scripts/e2e.mjs serve", url: "http://localhost:3100/login", timeout: 60_000, reuseExistingServer: true },
})
