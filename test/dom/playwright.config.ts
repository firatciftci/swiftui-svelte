import path from "node:path";
import process from "node:process";
import { defineConfig, devices } from "playwright/test";

const port = 4173;

export default defineConfig({
  testDir: import.meta.dirname,
  testMatch: "*.spec.ts",
  outputDir: path.join(import.meta.dirname, "test-results"),
  fullyParallel: true,
  forbidOnly: process.env.CI != null,
  retries: process.env.CI == null ? 0 : 1,
  reporter: process.env.CI == null ? "list" : [["github"], ["list"]],
  use: {
    baseURL: `http://localhost:${String(port)}`,
    testIdAttribute: "data-testid",
    headless: true,
  },
  webServer: {
    command: `vite build && vite preview --port ${String(port)} --strictPort`,
    url: `http://localhost:${String(port)}`,
    reuseExistingServer: process.env.CI == null,
    cwd: import.meta.dirname,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
