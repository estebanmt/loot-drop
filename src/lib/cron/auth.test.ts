import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cronAuth } from "./auth";

const SECRET = "a-long-enough-cron-secret-1234";

describe("cronAuth", () => {
  it("accepts the Bearer header Vercel Cron sends", () => {
    assert.equal(cronAuth(`Bearer ${SECRET}`, SECRET), "ok");
  });

  it("refuses a request without the header", () => {
    assert.equal(cronAuth(null, SECRET), "unauthorized");
    assert.equal(cronAuth(undefined, SECRET), "unauthorized");
    assert.equal(cronAuth("", SECRET), "unauthorized");
  });

  it("refuses a wrong secret, a missing Bearer prefix and near misses", () => {
    assert.equal(cronAuth("Bearer wrong", SECRET), "unauthorized");
    assert.equal(cronAuth(SECRET, SECRET), "unauthorized");
    assert.equal(cronAuth(`bearer ${SECRET}`, SECRET), "unauthorized");
    assert.equal(cronAuth(`Bearer ${SECRET} `, SECRET), "unauthorized");
    assert.equal(cronAuth(`Bearer ${SECRET.slice(0, -1)}`, SECRET), "unauthorized");
  });

  it("is disabled without a secret, or with a short one, whatever is sent", () => {
    assert.equal(cronAuth("Bearer ", undefined), "disabled");
    assert.equal(cronAuth("Bearer ", ""), "disabled");
    assert.equal(cronAuth("Bearer short", "short"), "disabled");
  });
});
