import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { cleanUp, E2E_DATE } from "./helpers";

/**
 * The result endpoint and answer reports (PLAN.md step 19) refuse what they must: the result of an unfinished run
 * (its reveal names valid answers), reports before the run is over, and malformed reports. The smoke test covers a
 * finished run's result and a report that reaches the database.
 */

const MODE = "hardcore";
const playerId = randomUUID();

test.afterAll(async ({ request }) => {
  await cleanUp(request, playerId, MODE);
});

test("an unfinished run has no result and can't report answers", async ({ request }) => {
  const created = await request.post("/api/runs", { data: { mode: MODE, playerId, date: E2E_DATE } });
  expect(created.ok()).toBe(true);
  const run = await created.json();
  expect(run.finished).toBe(false);

  const result = await request.get(`/api/runs/${run.runId}/result?playerId=${playerId}`);
  expect(result.status()).toBe(409);
  expect((await result.json()).error.code).toBe("run_not_finished");

  // Another player can't read it either.
  const other = await request.get(`/api/runs/${run.runId}/result?playerId=${randomUUID()}`);
  expect(other.status()).toBe(404);

  const report = await request.post("/api/reports", { data: { runId: run.runId, playerId, room: 1, gameId: 1 } });
  expect(report.status()).toBe(409);
  expect((await report.json()).error.code).toBe("run_not_finished");

  for (const data of [{}, { runId: run.runId, playerId, room: 0, gameId: 1 }, { runId: run.runId, playerId, room: 1, gameId: "x" }, { runId: "nope", playerId, room: 1, gameId: 1 }]) {
    const bad = await request.post("/api/reports", { data });
    expect(bad.status(), JSON.stringify(data)).toBe(400);
  }
});
