import path from "node:path";
import process from "node:process";
import { defineConfig, devices } from "playwright/test";

const port = Number(process.env.SN_DOM_PORT ?? 4173);
const catalogPort = port + 1;
process.env.SN_CATALOG_URL = `http://localhost:${String(catalogPort)}`;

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
  webServer: [
    {
      command: `vite build && vite preview --port ${String(port)} --strictPort`,
      url: `http://localhost:${String(port)}`,
      reuseExistingServer: process.env.CI == null,
      cwd: import.meta.dirname,
    },
    {
      command: `pnpm run web:catalog && vite preview --config example/vite.web.config.ts --port ${String(catalogPort)} --strictPort`,
      url: process.env.SN_CATALOG_URL,
      reuseExistingServer: process.env.CI == null,
      cwd: path.join(import.meta.dirname, "../.."),
      env: { NODE_ENV: "development", SN_MAP_STYLE: "" },
      timeout: 300_000,
    },
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
