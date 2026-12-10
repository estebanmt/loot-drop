import { expect, test } from "@playwright/test";

/** Dev-only tools must not exist in a production build (D16, PLAN.md step 10). */

const DEV_PAGES = ["/design-lab", "/design-lab/art-style", "/design-lab/room-layout", "/design-lab/chest", "/design-lab/boss", "/design-lab/result", "/design-lab/home", "/design-lab/adventurers", "/dev/catalogue", "/dev/categories", "/dev/puzzle"];

for (const path of DEV_PAGES) {
  test(`${path} is a 404 in production`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
  });
}

test("the dev reset endpoint is a 404 in production", async ({ request }) => {
  const response = await request.post("/api/dev/reset-run", {
    data: { playerId: "00000000-0000-4000-8000-000000000000", mode: "normal" },
  });
  expect(response.status()).toBe(404);
});

test("the date override is refused in production", async ({ request }) => {
  const response = await request.get("/api/puzzle?mode=normal&date=2000-01-01");
  expect(response.status()).toBe(400);
  expect((await response.json()).error.code).toBe("date_not_allowed");
});

test("the game itself is served", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByTestId("play-normal")).toBeVisible();
  await expect(page.getByTestId("dev-bar")).toHaveCount(0);
});
