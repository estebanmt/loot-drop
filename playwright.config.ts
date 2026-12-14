import { defineConfig, devices } from "@playwright/test";

// End-to-end smoke test (D18). Reuses a running `npm run dev` on the port, or starts one.
const port = Number(process.env.E2E_PORT ?? 3000);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "e2e",
  // Production-build checks run separately (`npm run test:e2e:prod`, playwright.prod.config.ts), and so do the
  // read-only checks of the live site (`npm run test:e2e:live`, playwright.live.config.ts).
  testIgnore: ["**/*.prod.spec.ts", "**/*.live.spec.ts"],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  reporter: [["list"]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run dev -- --port ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
