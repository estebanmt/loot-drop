import { defineConfig, devices } from "@playwright/test";

// Read-only checks of the live site (`npm run test:e2e:live`, PLAN.md step 27): `e2e/*.live.spec.ts` against
// https://loot-drop-wheat.vercel.app, or `LIVE_URL`. No web server is started, nothing is written to the database.
const baseURL = (process.env.LIVE_URL ?? "https://loot-drop-wheat.vercel.app").replace(/\/$/, "");

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.live.spec.ts",
  workers: 1,
  retries: 1,
  timeout: 60_000,
  reporter: [["list"]],
  use: { baseURL },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
