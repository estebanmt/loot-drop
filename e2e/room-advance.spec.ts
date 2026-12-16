import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { modeConfig } from "../src/config/game";

import { cleanUp, E2E_DATE, gameNames, lockedRooms, nextRoom, pick, topAnswers, waitForRoom } from "./helpers";

/**
 * Between rooms (step 29, D88, L11): after a room's outcome the game waits for the player, and only their go-ahead
 * (the button where the input was, the glowing door, or Enter) starts the next room on the server. A wait longer
 * than a room's timer still gives the next room its full time; a reload comes back to the same wait; going on
 * offline shows the banner and retries; a day that ends while waiting says so. On a phone the focus stays in the
 * read-only input throughout (what keeps a phone's keyboard open), with taps as well as keys.
 */

const PHONE = { viewport: { width: 375, height: 553 }, isMobile: true, hasTouch: true };
const players: { id: string; mode: string }[] = [];

test.afterAll(async ({ request }) => {
  for (const p of players) await cleanUp(request, p.id, p.mode);
});

/** Opens the play page and starts room 1 ("Comenzar"); returns the player's id. */
async function begin(page: Page, mode: "normal" | "hardcore", via: "click" | "tap" = "click") {
  await page.goto(`/play/${mode}?date=${E2E_DATE}`);
  const start = page.getByTestId("enter-room");
  await expect(start).toBeVisible({ timeout: 60_000 });
  const id = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
  players.push({ id, mode });
  if (via === "tap") await start.tap();
  else await start.click();
  await waitForRoom(page, 1);
  return id;
}

/** The run as the server has it (today's run for this player; asking again changes nothing once room 1 started). */
async function serverRun(request: APIRequestContext, mode: string, playerId: string) {
  const res = await request.post("/api/runs", { data: { mode, playerId, date: E2E_DATE } });
  expect(res.ok()).toBe(true);
  return res.json();
}

/**
 * Waits for the wait after room `room`: the way on, the glowing door, the timer still, and the focus in the read-only
 * input (or, after a reload, on the way on itself).
 */
async function expectWaiting(page: Page, room: number, { focus = "input" }: { focus?: "input" | "button" } = {}) {
  const run = page.getByTestId("run");
  await expect(run).toHaveAttribute("data-room", String(room), { timeout: 20_000 });
  await expect(run).toHaveAttribute("data-stage", "waiting", { timeout: 20_000 });
  const button = page.getByTestId("next-room");
  await expect(button).toBeVisible();
  await expect(page.getByTestId("door-glow")).toBeVisible();
  await expect(page.getByTestId("timer")).toHaveAttribute("data-running", "false");
  const input = page.getByTestId("answer-input");
  await expect(input).toHaveAttribute("readonly", "");
  await expect(focus === "input" ? input : button).toBeFocused();
}

test.describe("Hardcore on a phone", () => {
  test.use(PHONE);

  test("waits longer than a room's timer: nothing starts until the tap, then the next room gets its full time", async ({ page, request }) => {
    const MODE = "hardcore";
    const seconds = modeConfig(MODE).roomTimerSeconds;
    const top = topAnswers(await lockedRooms(MODE))[0];
    const names = await gameNames([top.id]);
    const playerId = await begin(page, MODE, "tap");

    await pick(page, { id: top.id, name: names.get(top.id)! });
    await expectWaiting(page, 1);
    const button = page.getByTestId("next-room");
    await expect(button).toHaveAccessibleName("Entrar a la sala 2");
    // Thumb-sized: the button and the door's target.
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const door = (await page.getByTestId("door-target").boundingBox())!;
    expect(Math.min(door.width, door.height)).toBeGreaterThanOrEqual(44);
    // The outcome and the way on, announced once.
    await expect(page.getByTestId("announcer")).toContainText("Pulsa Enter para entrar a la sala 2.");
    // The server hasn't started room 2: no timer, no category (D36).
    let view = await serverRun(request, MODE, playerId);
    expect(view.rooms[1].status).toBe("pending");
    expect(view.rooms[1].name).toBeUndefined();

    // Longer than a whole room: still waiting, still nothing started.
    await page.waitForTimeout(seconds * 1000 + 1_500);
    await expectWaiting(page, 1);
    view = await serverRun(request, MODE, playerId);
    expect(view.rooms[1].status).toBe("pending");

    await button.tap();
    await waitForRoom(page, 2);
    await expect(page.getByTestId("timer")).toHaveAttribute("data-running", "true");
    // The server started it on the tap: (nearly) the whole timer is left, on its clock and on screen.
    view = await serverRun(request, MODE, playerId);
    expect(view.rooms[1].status).toBe("open");
    expect(Date.parse(view.rooms[1].endsAt) - Date.parse(view.serverNow)).toBeGreaterThan(seconds * 1000 - 4_000);
    const label = (await page.getByTestId("timer").getAttribute("aria-label")) ?? "";
    expect(Number(label.match(/\d+/)?.[0])).toBeGreaterThanOrEqual(seconds - 3);
  });
});

test.describe("Normal on a phone", () => {
  test.use(PHONE);

  test("goes on by the keyboard's Enter, a tap on the button and a tap on the door, the focus kept in the input", async ({ page }) => {
    const MODE = "normal";
    const top = topAnswers(await lockedRooms(MODE)).slice(0, 3);
    const names = await gameNames(top.map((t) => t.id));
    await begin(page, MODE, "tap");
    const input = page.getByTestId("answer-input");

    // Room 1 → 2: Enter (a phone keyboard's Go key), the focus never left the input.
    await pick(page, { id: top[0].id, name: names.get(top[0].id)! });
    await expectWaiting(page, 1);
    await nextRoom(page, 1, { via: "enter" });

    // Room 2 → 3: a tap on the button doesn't take the focus (the keyboard would close).
    await pick(page, { id: top[1].id, name: names.get(top[1].id)! });
    await expectWaiting(page, 2);
    await page.getByTestId("next-room").tap();
    await expect(page.getByTestId("run")).not.toHaveAttribute("data-stage", "waiting");
    await expect(input).toBeFocused();
    await waitForRoom(page, 3);

    // Room 3 → 4: a tap on the glowing door.
    await pick(page, { id: top[2].id, name: names.get(top[2].id)! });
    await expectWaiting(page, 3);
    await nextRoom(page, 3, { via: "door-tap" });
  });
});

test.describe("English on desktop", () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: "loot-drop-locale", value: "en", url: baseURL! }]);
  });

  test("a reload while waiting comes back to the wait; going on offline shows the banner, can't be pressed twice, and goes through", async ({ page, request }) => {
    const MODE = "normal";
    const top = topAnswers(await lockedRooms(MODE))[0];
    const names = await gameNames([top.id]);
    const playerId = await begin(page, MODE);

    await pick(page, { id: top.id, name: names.get(top.id)! });
    await expectWaiting(page, 1);
    await expect(page.getByTestId("next-room")).toHaveAccessibleName("Enter room 2");
    await expect(page.getByTestId("announcer")).toContainText("Press Enter to go into room 2.");

    // A reload: the same wait (not the lobby), the chest and the label as they were, the slot filled.
    await page.reload();
    await expect(page.getByTestId("run")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("enter-room")).toHaveCount(0);
    await expectWaiting(page, 1, { focus: "button" });
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-tier", top.tier);
    await expect(page.getByTestId("chest-reveal")).toHaveAttribute("data-play", top.tier);
    await expect(page.locator('[data-testid="hud-inventory"] [data-room="1"]')).toHaveAttribute("data-tier", top.tier);
    expect((await serverRun(request, MODE, playerId)).rooms[1].status).toBe("pending");

    // Offline as the player goes on: the walk plays, then the banner while it retries; nothing to press twice.
    await page.route("**/api/runs/*/rooms/2/start", (route) => route.abort("internetdisconnected"));
    await page.keyboard.press("Enter");
    const banner = page.getByTestId("connection-banner");
    await expect(banner).toBeVisible({ timeout: 10_000 });
    await expect(banner).toHaveAttribute("data-issue", "offline");
    await expect(banner).toContainText("No connection");
    await expect(page.getByTestId("next-room")).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("run")).toHaveAttribute("data-stage", "starting");

    await page.unroute("**/api/runs/*/rooms/2/start");
    await waitForRoom(page, 2);
    await expect(banner).toBeHidden();
    await expect(page.getByTestId("timer")).toHaveAttribute("data-running", "true");
  });
});

test("the day ends while waiting: going on says the puzzle is no longer available", async ({ page }) => {
  const MODE = "normal";
  const top = topAnswers(await lockedRooms(MODE))[0];
  const names = await gameNames([top.id]);
  await begin(page, MODE);
  await pick(page, { id: top.id, name: names.get(top.id)! });
  await expectWaiting(page, 1);
  // What the server answers once the day is over (D79).
  await page.route("**/api/runs/*/rooms/2/start", (route) =>
    route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: { code: "puzzle_over", message: "This puzzle's day is over" } }) }),
  );
  await page.getByTestId("next-room").click();
  const notice = page.getByTestId("puzzle-unavailable");
  await expect(notice).toBeVisible({ timeout: 15_000 });
  await expect(notice).toContainText("Este puzzle ya terminó");
});
