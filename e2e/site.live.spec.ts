import { expect, test, type Page } from "@playwright/test";

import { GAME_MODES } from "../src/config/game";
import { LOCALE_COOKIE } from "../src/i18n/locale";
import { addDays, puzzleDateAt, puzzleNumber } from "../src/lib/puzzles/day";

/**
 * Read-only checks of the live site (PLAN.md step 27), to rerun after every deploy:
 *
 *   npm run test:e2e:live                       # https://loot-drop-wheat.vercel.app
 *   LIVE_URL=https://… npm run test:e2e:live     # another address
 *
 * Nothing here writes to the database: no run, no answer, no report, no login. The play page is only fetched as
 * HTML (its script, which creates the run, never executes), the browser refuses every non-GET request, and the
 * requests that are refused (the cron without its secret, the dev reset) are turned away before any write.
 */

const today = puzzleDateAt(new Date());

const FIXED_HEADERS: Record<string, RegExp> = {
  "x-content-type-options": /^nosniff$/,
  "referrer-policy": /^strict-origin-when-cross-origin$/,
  "x-frame-options": /^DENY$/,
  "permissions-policy": /camera=\(\)/,
  "strict-transport-security": /max-age=\d+/,
};

const DEV_PAGES = [
  "/design-lab",
  "/design-lab/art-style",
  "/design-lab/room-layout",
  "/design-lab/chest",
  "/design-lab/boss",
  "/design-lab/result",
  "/design-lab/home",
  "/design-lab/adventurers",
  "/design-lab/tiers",
  "/dev/catalogue",
  "/dev/categories",
  "/dev/puzzle",
  "/dev/throw",
];

/** A browser page that can only read: any other request fails the test instead of reaching the server. */
async function readOnlyPage(page: Page) {
  const refused: string[] = [];
  await page.route("**/*", (route) => {
    const method = route.request().method();
    if (method === "GET" || method === "HEAD") return route.continue();
    refused.push(`${method} ${route.request().url()}`);
    return route.abort();
  });
  return refused;
}

test("the database is up and today is locked in both modes", async ({ request }) => {
  const res = await request.get("/api/health");
  const body = await res.json();
  expect(res.status(), JSON.stringify(body)).toBe(200);
  expect(body).toMatchObject({ ok: true, db: "up", schema: "loot_drop" });
  expect(body.puzzles.today.date).toBe(today);
  for (const mode of GAME_MODES) expect(body.puzzles.today.locked[mode], `today (${today}) ${mode}`).toBe(true);
  test.info().annotations.push({ type: "tomorrow", description: `${addDays(today, 1)}: ${JSON.stringify(body.puzzles.tomorrow.locked)}` });
});

test("a page has the security headers and a nonce CSP that covers each of its scripts", async ({ request }) => {
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  const headers = res.headers();
  for (const [name, value] of Object.entries(FIXED_HEADERS)) expect(headers[name], name).toMatch(value);
  expect(headers["x-powered-by"]).toBeUndefined();
  const csp = headers["content-security-policy"];
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce, "a nonce in script-src").toBeTruthy();
  const scriptSrc = csp.match(/script-src [^;]*/)![0];
  expect(scriptSrc).toContain("'strict-dynamic'");
  expect(scriptSrc).not.toContain("'unsafe-inline'");
  expect(csp).not.toContain("'unsafe-eval'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("https://images.igdb.com");
  const html = await res.text();
  const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
  expect(scripts.length).toBeGreaterThan(0);
  for (const tag of scripts) expect(tag, "every script carries the nonce").toContain(`nonce="${nonce}"`);
  expect((await request.get("/")).headers()["content-security-policy"], "a fresh nonce per request").not.toBe(csp);
});

test("API routes have the security headers and a policy that allows nothing", async ({ request }) => {
  for (const path of ["/api/health", "/api/puzzle?mode=normal", "/api/search?q=zelda&mode=normal"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    const headers = res.headers();
    for (const [name, value] of Object.entries(FIXED_HEADERS)) expect(headers[name], `${path} ${name}`).toMatch(value);
    expect(headers["content-security-policy"], path).toBe("default-src 'none'; frame-ancestors 'none'");
  }
});

test("the home loads with today's puzzle number, the IGDB credit and no CSP violation", async ({ page }) => {
  const refused = await readOnlyPage(page);
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  const response = await page.goto("/", { waitUntil: "networkidle" });
  expect(response?.status()).toBe(200);
  await expect(page.getByTestId("home-sign")).toContainText(`#${puzzleNumber(today)}`);
  await expect(page.getByTestId("site-footer").getByRole("link", { name: "IGDB" })).toHaveAttribute("href", "https://www.igdb.com");
  await expect(page.getByTestId("dev-bar")).toHaveCount(0);
  await page.getByTestId("home-stats").click();
  await expect(page.getByTestId("stats-modal")).toBeVisible();
  expect(problems).toEqual([]);
  expect(refused).toEqual([]);
});

test("the play page is served without category names (its HTML only: no run is created)", async ({ request }) => {
  for (const mode of GAME_MODES) {
    const res = await request.get(`/play/${mode}`);
    expect(res.status(), mode).toBe(200);
    const html = await res.text();
    expect(html, mode).toContain(`#${puzzleNumber(today)}`);
    expect(html, mode).not.toContain('data-testid="puzzle-unavailable"');
  }
});

for (const path of DEV_PAGES) {
  test(`${path} is a 404`, async ({ request }) => {
    expect((await request.get(path)).status()).toBe(404);
  });
}

test("the dev reset is a 404 and the nightly job needs its secret", async ({ request }) => {
  const reset = await request.post("/api/dev/reset-run", { data: { playerId: "00000000-0000-4000-8000-000000000000", mode: "normal" } });
  expect(reset.status()).toBe(404);
  // 401, not 503: the deployment has a CRON_SECRET of 16+ characters (503 means it's missing).
  const cron = await request.get("/api/cron/daily");
  expect(cron.status(), await cron.text()).toBe(401);
  const wrong = await request.get("/api/cron/daily", { headers: { Authorization: "Bearer not-the-secret-not-the-secret" } });
  expect(wrong.status()).toBe(401);
});

test("the admin login is enabled (both admin variables are set)", async ({ page }) => {
  const refused = await readOnlyPage(page);
  expect((await page.goto("/admin/login"))?.status()).toBe(200);
  await expect(page.getByText(/admin page is disabled/)).toHaveCount(0);
  await expect(page.locator('input[type="password"]')).toBeVisible();
  expect(refused).toEqual([]);
});

test("the date override is refused", async ({ request, page }) => {
  const api = await request.get("/api/puzzle?mode=normal&date=2000-01-01");
  expect(api.status()).toBe(400);
  expect((await api.json()).error.code).toBe("date_not_allowed");
  const refused = await readOnlyPage(page);
  await page.goto("/play/normal?date=2000-01-01");
  await expect(page.getByTestId("puzzle-unavailable").locator("[data-reason]")).toHaveAttribute("data-reason", "date");
  expect(refused).toEqual([]);
});

test("the Open Graph image and the tab icon are served", async ({ page, request, baseURL }) => {
  await readOnlyPage(page);
  await page.goto("/");
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(og, "an absolute URL on this site").toMatch(new RegExp(`^${baseURL!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/opengraph-image`));
  const image = await request.get(new URL(og!).pathname + new URL(og!).search);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
  const icon = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect(icon).toMatch(/icon/);
  const iconRes = await request.get(icon!);
  expect(iconRes.status()).toBe(200);
  expect(iconRes.headers()["content-type"]).toMatch(/^image\/svg\+xml/);
});

for (const locale of ["es-CL", "en"] as const) {
  test(`the 404 and "puzzle not available" pages, in ${locale}`, async ({ page, baseURL }) => {
    const refused = await readOnlyPage(page);
    await page.context().addCookies([{ name: LOCALE_COOKIE, value: locale, url: baseURL! }]);
    const missing = await page.goto("/no-such-page");
    expect(missing?.status()).toBe(404);
    await expect(page.getByTestId("not-found")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    const badMode = await page.goto("/play/easy");
    expect(badMode?.status()).toBe(404);
    await expect(page.getByTestId("puzzle-unavailable").locator("[data-reason]")).toHaveAttribute("data-reason", "mode");
    expect(refused).toEqual([]);
  });
}
