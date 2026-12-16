import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { RoomStatus } from "./views";
import { waitingAfter } from "./between-rooms";

const run = (currentRoom: number | null, statuses: RoomStatus[]) => ({
  currentRoom,
  rooms: statuses.map((status, i) => ({ room: i + 1, slot: "weapon" as const, status, gs: 0 })),
});
const rest = (n: number): RoomStatus[] => Array.from({ length: n }, () => "pending");

describe("waitingAfter (D88)", () => {
  it("waits after a resolved room whose next room hasn't started, whatever the outcome", () => {
    for (const status of ["correct", "wrong", "timeout"] as const) {
      assert.equal(waitingAfter(run(2, [status, ...rest(6)])), 1, status);
    }
    assert.equal(waitingAfter(run(6, ["correct", "wrong", "timeout", "correct", "correct", "pending", "pending"])), 5);
  });

  it("doesn't wait before room 1, inside an open room, or once the run is over", () => {
    assert.equal(waitingAfter(run(1, rest(7))), null);
    assert.equal(waitingAfter(run(2, ["correct", "open", ...rest(5)])), null);
    assert.equal(waitingAfter(run(null, ["correct", "correct", "correct", "correct", "correct", "correct", "wrong"])), null);
  });
});
