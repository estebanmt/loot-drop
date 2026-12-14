import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DateNotAllowedError } from "@/lib/dev/date-override";
import { RunRuleError } from "@/lib/runs/rules";

import { apiRoute, errorToResponse, MAX_BODY_BYTES, readJson } from "./http";

const post = (body: BodyInit | null, headers: Record<string, string> = { "content-type": "application/json" }) =>
  new Request("http://localhost/api/answer", { method: "POST", body, headers });

async function refusal(result: Awaited<ReturnType<typeof readJson>>) {
  assert.ok("response" in result, "expected a refusal");
  return { status: result.response.status, json: (await result.response.json()) as { error: { code: string; message: string } } };
}

describe("readJson", () => {
  it("reads a JSON object", async () => {
    const result = await readJson(post(JSON.stringify({ a: 1 })));
    assert.deepEqual(result, { body: { a: 1 } });
    assert.deepEqual(await readJson(post("{}", { "content-type": "application/json; charset=utf-8" })), { body: {} });
  });
  it("refuses bodies that aren't sent as JSON (415)", async () => {
    for (const headers of [{}, { "content-type": "text/plain" }, { "content-type": "application/x-www-form-urlencoded" }] as Record<string, string>[]) {
      const r = await refusal(await readJson(post("{}", headers)));
      assert.equal(r.status, 415);
      assert.equal(r.json.error.code, "unsupported_media_type");
    }
  });
  it("refuses malformed JSON and anything but an object (400)", async () => {
    for (const body of ["{", "not json", "", "null", "[]", "[1,2]", "5", '"text"', "true"]) {
      const r = await refusal(await readJson(post(body)));
      assert.equal(r.status, 400, body);
      assert.equal(r.json.error.code, "bad_request");
      assert.doesNotMatch(r.json.error.message, /at |SyntaxError|position/, "no parser internals in the message");
    }
  });
  it("refuses oversized bodies (413), whether or not Content-Length says so", async () => {
    const big = JSON.stringify({ q: "x".repeat(MAX_BODY_BYTES) });
    const r = await refusal(await readJson(post(big)));
    assert.equal(r.status, 413);
    assert.equal(r.json.error.code, "body_too_large");
    // A streamed body has no Content-Length: the reader stops at the limit.
    const stream = new ReadableStream({
      start(controller) {
        for (let i = 0; i < 10; i++) controller.enqueue(new TextEncoder().encode("x".repeat(1024)));
        controller.close();
      },
    });
    const streamed = new Request("http://localhost/api/answer", { method: "POST", body: stream, headers: { "content-type": "application/json" }, duplex: "half" } as RequestInit);
    assert.equal((await refusal(await readJson(streamed))).status, 413);
    // Just under the limit is fine.
    const fits = JSON.stringify({ q: "x".repeat(MAX_BODY_BYTES - 20) });
    assert.ok("body" in (await readJson(post(fits))));
  });
});

describe("errorToResponse", () => {
  it("answers rule refusals and date refusals with their status and code", async () => {
    const rule = errorToResponse(new RunRuleError("run_not_found", "No such run for this player", 404), "test");
    assert.equal(rule.status, 404);
    assert.deepEqual(await rule.json(), { error: { code: "run_not_found", message: "No such run for this player" } });
    const date = errorToResponse(new DateNotAllowedError("Only today's puzzle can be played"), "test");
    assert.equal(date.status, 400);
    assert.equal(((await date.json()) as { error: { code: string } }).error.code, "date_not_allowed");
  });
  it("answers anything else with a bare 500: no message, stack or SQL", async (t) => {
    t.mock.method(console, "error", () => {});
    const error = new Error('insert into "loot_drop"."guesses" failed: value "99999999999" is out of range for type integer');
    const res = errorToResponse(error, "test");
    assert.equal(res.status, 500);
    const text = await res.text();
    assert.equal(text, JSON.stringify({ error: { code: "internal", message: "Something went wrong" } }));
    assert.equal(res.headers.get("cache-control"), "no-store");
  });
});

describe("apiRoute", () => {
  it("turns a thrown error into the same responses", async (t) => {
    t.mock.method(console, "error", () => {});
    const boom = apiRoute("test", async () => {
      throw new TypeError("Cannot read properties of undefined (reading 'validGameIds')");
    });
    const res = await boom();
    assert.equal(res.status, 500);
    assert.doesNotMatch(await res.text(), /validGameIds|TypeError/);
    const ok = apiRoute("test", async (n: number) => Response.json({ n }));
    assert.deepEqual(await (await ok(3)).json(), { n: 3 });
  });
});
