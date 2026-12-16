import { randomUUID } from "node:crypto";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { GAME_CONFIG, type GameMode } from "../src/config/game";
import { puzzleDateAt } from "../src/lib/puzzles/day";

import { gameNames, lockedRooms, nextRoom, pick, sql, topAnswers, waitForRoom, type Room } from "./helpers";

/**
 * Security in a production build (PLAN.md step 26).
 *
 * Headers: every page and API response carries the security headers; pages a content security policy whose nonce is
 * on every script; pages load without a single CSP violation.
 *
 * The leak check: nothing the browser receives before a run's result names a room's valid answers (other than the
 * player's own), its tier cutoffs or popularity order, or a room's category before the room starts. A production
 * build only plays today's puzzle, so this plays today's real puzzle: Normal through the browser (every response
 * body, the page's HTML and its RSC payloads collected), Hardcore through the API; both runs are deleted at the end.
 */

const today = puzzleDateAt(new Date());
const players: string[] = [];

test.afterAll(async () => {
  if (!players.length) return;
  await sql`delete from loot_drop.runs where player_id = any(${players}::uuid[]) and date = ${today}`;
  for (const p of players) await sql`delete from loot_drop.rate_limits where key like ${`%${p}`}`;
});

// ---------------------------------------------------------------------------------------------- headers and CSP

const FIXED_HEADERS: Record<string, RegExp> = {
  "x-content-type-options": /^nosniff$/,
  "referrer-policy": /^strict-origin-when-cross-origin$/,
  "x-frame-options": /^DENY$/,
  "permissions-policy": /camera=\(\)/,
  "strict-transport-security": /max-age=\d+/,
};

test("a page has the security headers and a nonce CSP that covers each of its scripts", async ({ request }) => {
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  const headers = res.headers();
  for (const [name, value] of Object.entries(FIXED_HEADERS)) expect(headers[name], name).toMatch(value);
  expect(headers["x-powered-by"]).toBeUndefined();
  const csp = headers["content-security-policy"];
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce, "a nonce in script-src").toBeTruthy();
  expect(csp).toContain("'strict-dynamic'");
  expect(csp).not.toContain("'unsafe-eval'");
  expect(csp).toMatch(/script-src [^;]*/);
  expect(csp.match(/script-src [^;]*/)![0]).not.toContain("'unsafe-inline'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("https://images.igdb.com");
  const html = await res.text();
  const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
  expect(scripts.length).toBeGreaterThan(0);
  for (const tag of scripts) expect(tag, "every script carries the nonce").toContain(`nonce="${nonce}"`);
  // A fresh nonce per request.
  const again = (await request.get("/")).headers()["content-security-policy"];
  expect(again).not.toBe(csp);
});

test("an API route has the security headers and a policy that allows nothing", async ({ request }) => {
  for (const path of ["/api/health", "/api/puzzle?mode=normal", "/api/search?q=zelda&mode=normal", "/api/puzzle?mode=nope"]) {
    const res = await request.get(path);
    const headers = res.headers();
    for (const [name, value] of Object.entries(FIXED_HEADERS)) expect(headers[name], `${path} ${name}`).toMatch(value);
    expect(headers["content-security-policy"], path).toBe("default-src 'none'; frame-ancestors 'none'");
  }
});

test("pages load with no CSP violation or console error", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/status of 404/.test(m.text())) problems.push(`${page.url()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
  for (const path of ["/", "/play/normal", "/play/hardcore", "/admin/login", "/no-such-page", "/play/easy"]) {
    await page.goto(path, { waitUntil: "networkidle" });
  }
  // Opening a play page creates the browser player's run of today's real puzzle: deleted with the others (step 27).
  const visitor = await page.evaluate(() => localStorage.getItem("loot-drop:player-id"));
  if (visitor) players.push(visitor);
  // The language switch and the stats modal run scripts too.
  await page.goto("/");
  await page.getByTestId("home-stats").click();
  await expect(page.getByTestId("stats-modal")).toBeVisible();
  expect(problems).toEqual([]);
});

test("API errors are clear 4xx JSON, never a stack trace or SQL", async ({ request }) => {
  const cases: { send: () => ReturnType<APIRequestContext["post"]>; status: number }[] = [
    { send: () => request.post("/api/answer", { data: "not json", headers: { "content-type": "application/json" } }), status: 400 },
    { send: () => request.post("/api/answer", { data: "x=1", headers: { "content-type": "application/x-www-form-urlencoded" } }), status: 415 },
    { send: () => request.post("/api/answer", { data: { pad: "x".repeat(5000) } }), status: 413 },
    { send: () => request.post("/api/answer", { data: { runId: randomUUID(), playerId: randomUUID(), room: 1, gameId: 99_999_999_999, attempt: 1 } }), status: 400 },
    { send: () => request.post("/api/answer", { data: { runId: randomUUID(), playerId: randomUUID(), room: 1, gameId: 1, attempt: 40_000 } }), status: 400 },
    { send: () => request.post(`/api/runs/${randomUUID()}/rooms/1e0/start`, { data: { playerId: randomUUID() } }), status: 400 },
    { send: () => request.post(`/api/runs/${randomUUID()}/rooms/8/timeout`, { data: { playerId: randomUUID() } }), status: 400 },
    { send: () => request.post("/api/runs", { data: [1, 2] }), status: 400 },
    { send: () => request.post("/api/reports", { data: { runId: "x", playerId: randomUUID(), room: 1, gameId: 1 } }), status: 400 },
    // A well-formed request for a run that isn't this player's: not found.
    { send: () => request.post(`/api/runs/${randomUUID()}/rooms/1/start`, { data: { playerId: randomUUID() } }), status: 404 },
  ];
  for (const c of cases) {
    const res = await c.send();
    const text = await res.text();
    expect(res.status(), text).toBe(c.status);
    const json = JSON.parse(text) as { error: { code: string; message: string } };
    expect(json.error.code).toBeTruthy();
    expect(text).not.toMatch(/\bat \w+ \(|node_modules|select |insert |loot_drop\.|stack/i);
  }
  for (const path of ["/api/runs/not-a-uuid?playerId=x", `/api/runs/${randomUUID()}/result`, "/api/search?mode=normal&q=" + "x".repeat(200), "/api/puzzle?mode=normal&date=2000-01-01"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBeGreaterThanOrEqual(400);
    expect(res.status(), path).toBeLessThan(500);
  }
});

// ------------------------------------------------------------------------------------------------ the leak check

/** What a response may never contain before the run's result. */
interface Secrets {
  /** Names of each room's best-known valid games (the player's own guesses excluded): a leak if any shows up. */
  names: Map<string, number>;
  /** Category names by room, both languages: a leak before that room starts. */
  categories: Map<number, string[]>;
}

const SECRET_KEYS = ["validGameIds", "valid_game_ids", "popularity", "cutoffs", "eligibleGames", "totalGames", "categoryKey"];

async function secretsFor(mode: GameMode, rooms: Room[], guessed: Set<number>): Promise<Secrets> {
  const ids = rooms.flatMap((r) =>
    r.validGameIds
      .map((id, i) => ({ id, p: r.popularity[i] }))
      .sort((a, b) => b.p - a.p)
      .slice(0, 25)
      .map((g) => g.id),
  );
  const names = await gameNames(ids.filter((id) => !guessed.has(id)));
  const leakable = new Map<string, number>();
  // Short names ("Doom", "Halo") can appear inside other words; long ones can't by accident.
  for (const [id, name] of names) if (name.length >= 8) leakable.set(name, id);
  const cats = (await sql`
    select r.room, r.name_es_cl, r.name_en from loot_drop.puzzle_rooms r join loot_drop.puzzles p on p.id = r.puzzle_id
    where p.date = ${today} and p.mode = ${mode} and p.status = 'locked'
  `) as unknown as { room: number; name_es_cl: string; name_en: string }[];
  return { names: leakable, categories: new Map(cats.map((c) => [c.room, [c.name_es_cl, c.name_en]])) };
}

/**
 * Whether a body names the game as a whole value: a JSON string (also escaped, inside the RSC payload) or an HTML
 * text node. Not as part of a longer name: the player's own "Grand Theft Auto V" doesn't name "Grand Theft Auto".
 */
function namesGame(body: string, name: string): boolean {
  if (!body.includes(name)) return false;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:"|\\\\"|>)${escaped}(?:"|\\\\"|<)`).test(body);
}

/** Checks one body received before the result. `startedRooms`: rooms whose category the player may see by now. */
function expectNoLeak(where: string, body: string, secrets: Secrets, startedRooms: number) {
  for (const key of SECRET_KEYS) expect(body, `${where}: the key "${key}"`).not.toContain(`"${key}"`);
  for (const [name, id] of secrets.names) expect(namesGame(body, name), `${where}: valid answer "${name}" (#${id})`).toBe(false);
  for (const [room, names] of secrets.categories) {
    if (room <= startedRooms) continue;
    for (const n of names) expect(body.includes(n), `${where}: room ${room}'s category "${n}" before it started`).toBe(false);
  }
}

/** Collects every same-origin response body the page receives, with the room the page was in at the time. */
function recordResponses(page: Page, origin: string) {
  const bodies: { url: string; body: string; room: number }[] = [];
  let room = 0;
  page.on("response", async (res) => {
    const url = res.url();
    if (!url.startsWith(origin) || url.includes("/_next/static/") || res.request().method() === "OPTIONS") return;
    const type = res.headers()["content-type"] ?? "";
    if (!/json|html|text\/x-component|text\/plain/.test(type)) return;
    const at = room;
    const body = await res.text().catch(() => "");
    bodies.push({ url, body, room: at });
  });
  return { bodies, setRoom: (r: number) => void (room = r) };
}

/** Plays the rest of a run through the API: each open or pending room started and timed out. */
async function timeOutRest(request: APIRequestContext, runId: string, playerId: string, from: number, check: (where: string, body: string, room: number) => void) {
  for (let room = from; room <= GAME_CONFIG.rooms; room++) {
    const start = await request.post(`/api/runs/${runId}/rooms/${room}/start`, { data: { playerId } });
    expect(start.ok(), await start.text()).toBe(true);
    check(`start ${room}`, await start.text(), room);
    const timeout = await request.post(`/api/runs/${runId}/rooms/${room}/timeout`, { data: { playerId } });
    expect(timeout.ok()).toBe(true);
    const body = await timeout.text();
    if (room < GAME_CONFIG.rooms) check(`timeout ${room}`, body, room);
    else {
      // The run just finished: its view is still only the player's own loot (the reveal comes with the result).
      const run = JSON.parse(body);
      expect(run.finished).toBe(true);
      check("the finishing timeout", body, room);
    }
  }
}

test("Normal in the browser: no response before the result leaks a room's answers", async ({ page, request, baseURL }) => {
  test.setTimeout(240_000);
  const origin = new URL(baseURL!).origin;
  // The first request settles today's puzzle if the nightly job hasn't (D71).
  expect((await request.get("/api/puzzle?mode=normal")).ok()).toBe(true);
  const rooms = await lockedRooms("normal", today);
  const top = topAnswers(rooms)[0];
  // Two games that aren't valid in room 2 (popular answers of other rooms: the hardest case for the check).
  const wrong = rooms
    .filter((r) => r.room !== 2)
    .flatMap((r) => r.validGameIds.map((id, i) => ({ id, p: r.popularity[i] })))
    .sort((a, b) => b.p - a.p)
    .map((g) => g.id)
    .filter((id, i, all) => !rooms[1].validGameIds.includes(id) && all.indexOf(id) === i && id !== top.id)
    .slice(0, 2);
  expect(wrong).toHaveLength(2);
  const names = await gameNames([top.id, ...wrong]);
  const secrets = await secretsFor("normal", rooms, new Set([top.id, ...wrong]));
  expect(secrets.names.size, "names to look for").toBeGreaterThan(20);

  const record = recordResponses(page, origin);
  await page.goto("/play/normal");
  await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
  const playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
  players.push(playerId);
  // The page's HTML, with its inline RSC payload, before anything started.
  expectNoLeak("the page's HTML", await page.content(), secrets, 0);

  await page.getByTestId("enter-room").click();
  await waitForRoom(page, 1);
  record.setRoom(1);
  await pick(page, { id: top.id, name: names.get(top.id)! });
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "correct");
  // Between rooms the player goes on (step 29); room 2 starts only then.
  await nextRoom(page, 1);
  record.setRoom(2);
  // Normal's retry, then the empty slot: neither reply may say which game would have been right.
  await pick(page, { id: wrong[0], name: names.get(wrong[0])! });
  await expect(page.getByTestId("notice")).not.toBeEmpty();
  await pick(page, { id: wrong[1], name: names.get(wrong[1])! });
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "wrong");
  await nextRoom(page, 2);
  record.setRoom(3);

  // Every response so far, searches apart (the whole catalogue by design, D19), checked against the room it came in.
  const seen = [...record.bodies];
  expect(seen.some((b) => b.url.includes("/api/answer"))).toBe(true);
  expect(seen.some((b) => b.url.includes("/api/runs"))).toBe(true);
  for (const b of seen) {
    if (b.url.includes("/api/search")) {
      // Search results carry only what autocomplete shows: no popularity, no order within a room.
      for (const r of JSON.parse(b.body).results as Record<string, unknown>[]) {
        expect(Object.keys(r).every((k) => ["id", "name", "badge", "year", "coverUrl"].includes(k)), JSON.stringify(r)).toBe(true);
      }
      continue;
    }
    // A room's start reply names its category, and may land just before the page shows that room.
    const started = Number(b.url.match(/\/rooms\/(\d)\/start/)?.[1] ?? 0);
    expectNoLeak(b.url, b.body, secrets, Math.max(b.room, started));
  }

  // Another player can't read this run.
  // (Creating the run again returns the same run: one per player, day and mode.)
  const run = (await request.post("/api/runs", { data: { mode: "normal", playerId } }).then((r) => r.json())).runId as string;
  expect(run).toMatch(/^[0-9a-f-]{36}$/);
  for (const path of [`/api/runs/${run}?playerId=${randomUUID()}`, `/api/runs/${run}/result?playerId=${randomUUID()}`]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
    expectNoLeak(path, await res.text(), secrets, 0);
  }
  // Its own result is refused until the run is over.
  expect((await request.get(`/api/runs/${run}/result?playerId=${playerId}`)).status()).toBe(409);

  // The rest of the run through the API (timeouts), every reply checked; the run just finished is checked too.
  await timeOutRest(request, run, playerId, 3, (where, body, room) => expectNoLeak(where, body, secrets, room));
  // After the run, the result may name answers (the reveal, D45).
  const result = await request.get(`/api/runs/${run}/result?playerId=${playerId}`);
  expect(result.status()).toBe(200);
  expect((await result.json()).rooms).toHaveLength(GAME_CONFIG.rooms);
});

test("Hardcore through the API: no reply before the result leaks a room's answers", async ({ request }) => {
  test.setTimeout(180_000);
  expect((await request.get("/api/puzzle?mode=hardcore")).ok()).toBe(true);
  const rooms = await lockedRooms("hardcore", today);
  const wrongId = rooms[1].validGameIds.find((id) => !rooms[0].validGameIds.includes(id))!;
  const playerId = randomUUID();
  players.push(playerId);
  const secrets = await secretsFor("hardcore", rooms, new Set([wrongId]));
  const check = (where: string, body: string, room: number) => expectNoLeak(where, body, secrets, room);

  const puzzle = await request.get("/api/puzzle?mode=hardcore");
  check("puzzle", await puzzle.text(), 0);
  const created = await request.post("/api/runs", { data: { mode: "hardcore", playerId } });
  check("run creation", await created.text(), 0);
  const { runId } = JSON.parse(await created.text());
  const started = await request.post(`/api/runs/${runId}/rooms/1/start`, { data: { playerId } });
  check("room 1 start", await started.text(), 1);
  // A wrong answer (a game valid in room 2): Hardcore's empty slot.
  const answer = await request.post("/api/answer", { data: { runId, playerId, room: 1, gameId: wrongId, attempt: 1, elapsedMs: 1000 } });
  const reply = await answer.json();
  expect(reply.valid).toBe(false);
  expect(Object.keys(reply).sort()).toEqual(["retryAllowed", "run", "timedOut", "valid"]);
  check("wrong answer", JSON.stringify(reply), 1);
  const view = await request.get(`/api/runs/${runId}?playerId=${playerId}`);
  check("run view", await view.text(), 1);
  await timeOutRest(request, runId, playerId, 2, check);
});

test("the share image is a plain picture", async ({ request }) => {
  const res = await request.get("/opengraph-image");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
});
