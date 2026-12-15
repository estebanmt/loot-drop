import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";
import { LOOK_IDS } from "@/lib/character/looks";

import {
  failed,
  MAX_ATTEMPT,
  MAX_ELAPSED_MS,
  MAX_INT,
  parseAnswer,
  parseDevReset,
  parsePuzzleQuery,
  parseReport,
  parseRoomAction,
  parseRoomParam,
  parseRunCreate,
  parseRunQuery,
} from "./validate";

const RUN = "8c7c4d0e-1f2a-4b3c-9d4e-5f6a7b8c9d0e";
const PLAYER = "00000000-0000-4000-8000-000000000001";

/** Values of the wrong type that every field must refuse. */
const WRONG_TYPES: unknown[] = [null, true, [], {}, "1", 1.5, -1, Number.NaN, Infinity];

function refused<T>(parsed: T | { error: string }, why: string) {
  assert.ok(failed(parsed), `${why}: expected an error, got ${JSON.stringify(parsed)}`);
}

describe("parseRoomParam", () => {
  it("takes 1–7 written as plain digits", () => {
    for (let room = 1; room <= GAME_CONFIG.rooms; room++) assert.equal(parseRoomParam(String(room)), room);
  });
  it("refuses out-of-range rooms and anything that isn't plain digits", () => {
    for (const raw of ["0", "8", "99", "100", "-1", "1.0", "1e0", " 1", "1 ", "0x1", "", "abc", "٣"]) {
      assert.equal(parseRoomParam(raw), null, raw);
    }
  });
});

describe("parsePuzzleQuery", () => {
  it("needs a known mode", () => {
    assert.deepEqual(parsePuzzleQuery("normal"), { mode: "normal" });
    assert.deepEqual(parsePuzzleQuery("hardcore"), { mode: "hardcore" });
    for (const mode of [null, "", "Normal", "easy", "normal "]) refused(parsePuzzleQuery(mode), String(mode));
  });
});

describe("parseRunCreate", () => {
  const ok = { mode: "normal", playerId: PLAYER };
  const parsed = { ...ok, look: "adventurer" };
  it("accepts a mode and a player, and an optional date string", () => {
    assert.deepEqual(parseRunCreate(ok), parsed);
    assert.deepEqual(parseRunCreate({ ...ok, date: "2000-01-01" }), { ...parsed, date: "2000-01-01" });
    assert.deepEqual(parseRunCreate({ ...ok, date: null }), parsed);
    assert.deepEqual(parseRunCreate({ ...ok, extra: "ignored" }), parsed);
  });
  it("takes the character: every known look, the regular adventurer when it's missing (pages from before step 28)", () => {
    for (const look of LOOK_IDS) assert.deepEqual(parseRunCreate({ ...ok, look }), { ...ok, look });
    assert.deepEqual(parseRunCreate({ ...ok, look: null }), parsed);
  });
  it("refuses an unknown or malformed character", () => {
    for (const look of [...WRONG_TYPES.filter((v) => v !== null), "", "Rogue", "wizard", "adventurer ", "x".repeat(500)]) refused(parseRunCreate({ ...ok, look }), `look ${String(look)}`);
  });
  it("refuses a missing body, bad modes, players and dates", () => {
    refused(parseRunCreate(null), "no body");
    for (const mode of [...WRONG_TYPES, "easy", undefined]) refused(parseRunCreate({ ...ok, mode }), `mode ${String(mode)}`);
    for (const playerId of [...WRONG_TYPES, "not-a-uuid", `${PLAYER}x`, undefined]) refused(parseRunCreate({ ...ok, playerId }), `player ${String(playerId)}`);
    for (const date of [5, true, {}, "2000-01-01T00:00:00Z"]) refused(parseRunCreate({ ...ok, date }), `date ${String(date)}`);
  });
});

describe("parseRunQuery", () => {
  it("needs a run id and a player id, both UUIDs", () => {
    assert.deepEqual(parseRunQuery(RUN, PLAYER), { runId: RUN, playerId: PLAYER });
    refused(parseRunQuery("1", PLAYER), "run id");
    refused(parseRunQuery(RUN, null), "no player");
    refused(parseRunQuery(RUN, ""), "empty player");
    refused(parseRunQuery(RUN, "' or 1=1 --"), "injection");
  });
});

describe("parseRoomAction", () => {
  it("reads the run and room from the URL and the player from the body", () => {
    assert.deepEqual(parseRoomAction({ runId: RUN, room: "3" }, { playerId: PLAYER }), { runId: RUN, playerId: PLAYER, room: 3 });
  });
  it("refuses out-of-range rooms, bad ids and a missing body", () => {
    refused(parseRoomAction({ runId: RUN, room: "0" }, { playerId: PLAYER }), "room 0");
    refused(parseRoomAction({ runId: RUN, room: "8" }, { playerId: PLAYER }), "room 8");
    refused(parseRoomAction({ runId: RUN, room: "x" }, { playerId: PLAYER }), "room x");
    refused(parseRoomAction({ runId: "run", room: "1" }, { playerId: PLAYER }), "run id");
    refused(parseRoomAction({ runId: RUN, room: "1" }, { playerId: 7 }), "player");
    refused(parseRoomAction({ runId: RUN, room: "1" }, null), "no body");
  });
});

describe("parseAnswer", () => {
  const ok = { runId: RUN, playerId: PLAYER, room: 2, gameId: 1020, attempt: 1, elapsedMs: 4200 };
  it("accepts a well-formed answer; elapsedMs is optional", () => {
    assert.deepEqual(parseAnswer(ok), ok);
    const { elapsedMs: _drop, ...rest } = ok;
    void _drop;
    assert.deepEqual(parseAnswer(rest), { ...rest, elapsedMs: null });
    assert.deepEqual(parseAnswer({ ...ok, elapsedMs: null }), { ...ok, elapsedMs: null });
  });
  it("refuses wrong types for every field", () => {
    for (const field of ["runId", "playerId", "room", "gameId", "attempt"] as const) {
      for (const value of [...WRONG_TYPES, undefined]) refused(parseAnswer({ ...ok, [field]: value }), `${field} = ${String(value)}`);
    }
    for (const value of ["1", true, -1, 1.5, {}]) refused(parseAnswer({ ...ok, elapsedMs: value }), `elapsedMs = ${String(value)}`);
  });
  it("refuses out-of-range rooms and numbers past their database columns", () => {
    refused(parseAnswer({ ...ok, room: 0 }), "room 0");
    refused(parseAnswer({ ...ok, room: GAME_CONFIG.rooms + 1 }), "room 8");
    refused(parseAnswer({ ...ok, gameId: 0 }), "game 0");
    refused(parseAnswer({ ...ok, gameId: MAX_INT + 1 }), "game past integer");
    assert.ok(!failed(parseAnswer({ ...ok, gameId: MAX_INT })), "the largest integer id is fine");
    refused(parseAnswer({ ...ok, gameId: Number.MAX_SAFE_INTEGER + 2 }), "game past safe integers");
    refused(parseAnswer({ ...ok, attempt: 0 }), "attempt 0");
    refused(parseAnswer({ ...ok, attempt: MAX_ATTEMPT + 1 }), "attempt past smallint use");
    refused(parseAnswer({ ...ok, elapsedMs: MAX_ELAPSED_MS + 1 }), "elapsed past a day");
  });
  it("refuses a missing body", () => refused(parseAnswer(null), "no body"));
});

describe("parseReport", () => {
  const ok = { runId: RUN, playerId: PLAYER, room: 7, gameId: 1942 };
  it("accepts a report and refuses malformed ones", () => {
    assert.deepEqual(parseReport(ok), ok);
    refused(parseReport(null), "no body");
    for (const field of ["runId", "playerId", "room", "gameId"] as const) {
      for (const value of [...WRONG_TYPES, undefined]) refused(parseReport({ ...ok, [field]: value }), `${field} = ${String(value)}`);
    }
    refused(parseReport({ ...ok, room: 8 }), "room 8");
    refused(parseReport({ ...ok, gameId: MAX_INT + 1 }), "game past integer");
  });
});

describe("parseDevReset", () => {
  it("needs a player and a mode, and takes an optional date", () => {
    assert.deepEqual(parseDevReset({ playerId: PLAYER, mode: "hardcore" }), { playerId: PLAYER, mode: "hardcore" });
    assert.deepEqual(parseDevReset({ playerId: PLAYER, mode: "normal", date: "2000-01-01" }), { playerId: PLAYER, mode: "normal", date: "2000-01-01" });
    refused(parseDevReset({ playerId: PLAYER, mode: "x" }), "mode");
    refused(parseDevReset({ playerId: "x", mode: "normal" }), "player");
    refused(parseDevReset({ playerId: PLAYER, mode: "normal", date: 1 }), "date");
    refused(parseDevReset(null), "no body");
  });
});
