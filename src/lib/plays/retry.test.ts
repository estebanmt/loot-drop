import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ApiError } from "./api";
import { issueOf, persist, retryDelayMs, type ConnectionIssue } from "./retry";

const offline = () => new ApiError(0, "network", "Failed to fetch");

describe("issueOf", () => {
  it("tells retryable failures from refusals", () => {
    assert.equal(issueOf(offline()), "offline");
    assert.equal(issueOf(new ApiError(503, "http_error", "Service Unavailable")), "server");
    assert.equal(issueOf(new ApiError(500, "internal", "Something went wrong")), "server");
    assert.equal(issueOf(new ApiError(429, "rate_limited", "slow down")), "limited");
    assert.equal(issueOf(new ApiError(409, "wrong_room", "…")), null);
    assert.equal(issueOf(new ApiError(404, "run_not_found", "…")), null);
    assert.equal(issueOf(new Error("x")), null);
  });
});

describe("retryDelayMs", () => {
  it("backs off 1, 2, 4, then 8 s", () => {
    assert.deepEqual([1, 2, 3, 4, 5, 9].map(retryDelayMs), [1000, 2000, 4000, 8000, 8000, 8000]);
  });
});

describe("persist", () => {
  it("retries through network and server failures, reporting each, and clears the issue on success", async () => {
    const results: (() => Promise<string>)[] = [
      () => Promise.reject(offline()),
      () => Promise.reject(new ApiError(502, "http_error", "Bad Gateway")),
      () => Promise.resolve("ok"),
    ];
    const issues: (ConnectionIssue | null)[] = [];
    const waits: number[] = [];
    const value = await persist(() => results.shift()!(), {
      onIssue: (i) => issues.push(i),
      alive: () => true,
      wait: async (ms) => void waits.push(ms),
    });
    assert.equal(value, "ok");
    assert.deepEqual(issues, ["offline", "server", null]);
    assert.deepEqual(waits, [1000, 2000]);
  });
  it("passes a refusal straight through, without retrying", async () => {
    let calls = 0;
    const issues: (ConnectionIssue | null)[] = [];
    await assert.rejects(
      persist(() => {
        calls++;
        return Promise.reject(new ApiError(409, "attempt_mismatch", "…"));
      }, { onIssue: (i) => issues.push(i), alive: () => true, wait: async () => {} }),
      (e: unknown) => e instanceof ApiError && e.status === 409,
    );
    assert.equal(calls, 1);
    assert.deepEqual(issues, []);
  });
  it("a refusal after a retry clears the banner (the caller re-reads the run)", async () => {
    const results = [() => Promise.reject(offline()), () => Promise.reject(new ApiError(409, "game_already_guessed", "…"))];
    const issues: (ConnectionIssue | null)[] = [];
    await assert.rejects(persist(() => results.shift()!(), { onIssue: (i) => issues.push(i), alive: () => true, wait: async () => {} }));
    assert.deepEqual(issues, ["offline", null]);
  });
  it("stops once the screen is gone", async () => {
    let alive = true;
    let calls = 0;
    await assert.rejects(
      persist(() => {
        calls++;
        return Promise.reject(offline());
      }, { onIssue: () => {}, alive: () => alive, wait: async () => void (alive = false) }),
    );
    assert.equal(calls, 1);
  });
});
