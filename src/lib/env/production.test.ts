import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";

import { isVercelProduction, productionEnvMessage, productionEnvProblems } from "./production";

const GOOD = {
  DATABASE_URL: "postgresql://user:pa55word@ep-x-pooler.example.neon.tech/neondb?sslmode=require",
  CRON_SECRET: "c".repeat(GAME_CONFIG.cron.minSecretLength),
  ADMIN_PASSWORD: "p".repeat(GAME_CONFIG.admin.minPasswordLength),
  ADMIN_SESSION_SECRET: "s".repeat(GAME_CONFIG.admin.minSecretLength),
};

describe("productionEnvProblems", () => {
  it("accepts a complete environment, with or without the site address", () => {
    assert.deepEqual(productionEnvProblems(GOOD), []);
    assert.deepEqual(productionEnvProblems({ ...GOOD, NEXT_PUBLIC_SITE_URL: "https://loot-drop-wheat.vercel.app" }), []);
    assert.deepEqual(productionEnvProblems({ ...GOOD, NEXT_PUBLIC_SITE_URL: "https://lootdrop.example/" }), []);
  });

  it("names every missing variable", () => {
    assert.deepEqual(productionEnvProblems({}), [
      "DATABASE_URL is not set",
      "CRON_SECRET is not set",
      "ADMIN_PASSWORD is not set",
      "ADMIN_SESSION_SECRET is not set",
    ]);
    assert.deepEqual(productionEnvProblems({ ...GOOD, CRON_SECRET: "" }), ["CRON_SECRET is not set"]);
  });

  it("refuses secrets shorter than the code accepts", () => {
    const short = {
      ...GOOD,
      CRON_SECRET: "x".repeat(GAME_CONFIG.cron.minSecretLength - 1),
      ADMIN_PASSWORD: "x".repeat(GAME_CONFIG.admin.minPasswordLength - 1),
      ADMIN_SESSION_SECRET: "x".repeat(GAME_CONFIG.admin.minSecretLength - 1),
    };
    assert.deepEqual(productionEnvProblems(short), [
      `CRON_SECRET is shorter than ${GAME_CONFIG.cron.minSecretLength} characters`,
      `ADMIN_PASSWORD is shorter than ${GAME_CONFIG.admin.minPasswordLength} characters`,
      `ADMIN_SESSION_SECRET is shorter than ${GAME_CONFIG.admin.minSecretLength} characters`,
    ]);
  });

  it("checks the shape of the database URL and the site address", () => {
    assert.deepEqual(productionEnvProblems({ ...GOOD, DATABASE_URL: "mysql://nope" }), ["DATABASE_URL is not a postgres:// connection string"]);
    assert.deepEqual(productionEnvProblems({ ...GOOD, NEXT_PUBLIC_SITE_URL: "http://lootdrop.example" }), ["NEXT_PUBLIC_SITE_URL must start with https://"]);
    assert.deepEqual(productionEnvProblems({ ...GOOD, NEXT_PUBLIC_SITE_URL: "https://lootdrop.example/play" }), [
      "NEXT_PUBLIC_SITE_URL must be an origin only (no path, query or #)",
    ]);
    assert.deepEqual(productionEnvProblems({ ...GOOD, NEXT_PUBLIC_SITE_URL: "lootdrop" }), ["NEXT_PUBLIC_SITE_URL is not a URL"]);
  });

  it("never repeats a value in its messages", () => {
    const secretish = {
      DATABASE_URL: "mysql://user:TOPSECRET-db@host/db",
      CRON_SECRET: "TOPSECRET-c",
      ADMIN_PASSWORD: "TOPSECRET",
      ADMIN_SESSION_SECRET: "TOPSECRET-s",
      NEXT_PUBLIC_SITE_URL: "TOPSECRET-url",
    };
    const message = productionEnvMessage(productionEnvProblems(secretish));
    assert.equal(productionEnvProblems(secretish).length, 5);
    assert.ok(!message.includes("TOPSECRET"), message);
    assert.match(message, /Vercel → Settings → Environment Variables/);
  });
});

describe("isVercelProduction", () => {
  it("is only true on Vercel's production environment", () => {
    assert.equal(isVercelProduction({ VERCEL_ENV: "production" }), true);
    assert.equal(isVercelProduction({ VERCEL_ENV: "preview" }), false);
    assert.equal(isVercelProduction({ NODE_ENV: "production" }), false);
  });
});
