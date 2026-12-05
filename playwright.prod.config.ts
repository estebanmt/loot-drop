import { defineConfig, devices } from "@playwright/test";

// Production-build checks (`npm run test:e2e:prod`): builds, starts `next start`, and runs `e2e/*.prod.spec.ts`.
const port = Number(process.env.E2E_PROD_PORT ?? 3200);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.prod.spec.ts",
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npm run start -- --port ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
