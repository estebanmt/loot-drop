import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { approvalPlan, effectiveChanged, effectivePuzzle, type AdminPuzzle } from "@/lib/admin/rules";

import { E2E_DATE } from "./day";
import { dayLockPlan, fallbackAllowed, lockDecision, type PuzzleStatus } from "./lock";

const TODAY = "2026-12-11";
const TOMORROW = "2026-12-12";

const puzzle = (id: number, status: PuzzleStatus, score: number | null, date = TOMORROW): AdminPuzzle => ({
  id,
  date,
  mode: "normal",
  status,
  source: status === "candidate" ? "generator" : "sample",
  score,
  hasRuns: false,
});

describe("dayLockPlan (the cron's auto-approval and lock, and the on-request fallback)", () => {
  it("approves the top candidate when nothing is chosen", () => {
    const day = [puzzle(1, "candidate", 70), puzzle(2, "candidate", 82), puzzle(3, "candidate", 82)];
    assert.deepEqual(dayLockPlan(day, TOMORROW, TODAY), { action: "approve", puzzleId: 2 });
  });

  it("locks the approved puzzle and leaves the candidates alone, even a better one", () => {
    const day = [puzzle(1, "candidate", 99), puzzle(2, "approved", 50)];
    assert.deepEqual(dayLockPlan(day, TOMORROW, TODAY), { action: "lock", puzzleId: 2 });
  });

  it("does nothing to a locked day (a locked sample included)", () => {
    const day = [puzzle(1, "candidate", 99), puzzle(5, "locked", null)];
    assert.deepEqual(dayLockPlan(day, TOMORROW, TODAY), { action: "none", puzzleId: 5 });
  });

  it("reports an empty day", () => {
    assert.deepEqual(dayLockPlan([], TOMORROW, TODAY), { action: "empty" });
  });

  it("never touches the browser tests' date or a past day", () => {
    assert.throws(() => dayLockPlan([], E2E_DATE, E2E_DATE), /browser tests/);
    assert.throws(() => dayLockPlan([], "2026-12-10", TODAY), /over/);
    assert.doesNotThrow(() => dayLockPlan([], TODAY, TODAY));
  });

  it("refuses puzzles of another day", () => {
    assert.throws(() => dayLockPlan([puzzle(1, "candidate", 1, TODAY)], TOMORROW, TODAY), /other days/);
  });

  it("agrees with the admin page: same puzzle as the effective one, an approval the admin rules allow, nothing to regenerate", () => {
    const days: AdminPuzzle[][] = [
      [puzzle(1, "candidate", 70), puzzle(2, "candidate", 82)],
      [puzzle(3, "candidate", null), puzzle(4, "candidate", 10)],
      [puzzle(5, "candidate", 40)],
    ];
    for (const day of days) {
      const plan = dayLockPlan(day, TOMORROW, TODAY);
      assert.equal(plan.action, "approve");
      if (plan.action !== "approve") continue;
      const target = day.find((p) => p.id === plan.puzzleId)!;
      assert.equal(target, effectivePuzzle(day));
      assert.deepEqual(approvalPlan(target, day, TODAY), { unapprove: null });
      // After the approval the effective puzzle is the same one: later days keep their candidates (D62).
      const after = day.map((p) => (p.id === target.id ? { ...p, status: "approved" as const } : p));
      assert.equal(effectivePuzzle(after)?.id, target.id);
      assert.equal(effectiveChanged([String(target.id)], [String(effectivePuzzle(after)!.id)]), false);
    }
  });

  it("is idempotent: after approving and locking, the same day needs nothing", () => {
    let day = [puzzle(1, "candidate", 70), puzzle(2, "candidate", 82)];
    const first = dayLockPlan(day, TOMORROW, TODAY);
    assert.equal(first.action, "approve");
    day = day.map((p) => (p.id === 2 ? { ...p, status: "locked" as const } : p));
    assert.deepEqual(dayLockPlan(day, TOMORROW, TODAY), { action: "none", puzzleId: 2 });
    assert.equal(lockDecision("locked"), "already-locked");
  });
});

describe("fallbackAllowed (D15)", () => {
  const now = new Date("2026-12-11T15:00:00Z");

  it("only for the current puzzle day", () => {
    assert.equal(fallbackAllowed("2026-12-11", now), true);
    assert.equal(fallbackAllowed("2026-12-12", now), false);
    assert.equal(fallbackAllowed("2026-12-10", now), false);
  });

  it("never for the browser tests' date, even if the clock says so", () => {
    assert.equal(fallbackAllowed(E2E_DATE, new Date("2000-01-01T12:00:00Z")), false);
  });
});
