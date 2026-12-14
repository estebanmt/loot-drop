"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";

import { enqueueRegeneration } from "@/lib/admin/regeneration-queue";
import { AdminError } from "@/lib/admin/rules";
import {
  applyReroll,
  approvePuzzle,
  approveReport,
  discardPuzzle,
  rejectReport,
  renameRoom,
  regenerate,
  rerollRoomOptions,
  unapprovePuzzle,
  type ActionOutcome,
  type RerollChoice,
} from "@/lib/admin/service";
import { logIn, logOut, requireAdmin } from "@/lib/admin/session";
import { MAX_INT } from "@/lib/api/validate";

/**
 * The admin page's server actions (PLAN.md step 23). Each is reachable by a plain POST, so each checks the session
 * first and validates its fields; refusals come back as `{ error }` for the form to show.
 */

const UNEXPECTED = "Something went wrong. The details are in the server log.";

export type ActionState = { ok: string } | { error: string } | null;

const int = (form: FormData, field: string): number => {
  const value = Number(form.get(field));
  // Ids and room numbers are 32-bit columns: a bigger number would reach the database and fail there.
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_INT) throw new AdminError("bad_request", `Missing or bad ${field}.`);
  return value;
};

async function guarded(run: () => Promise<ActionOutcome>): Promise<ActionState> {
  try {
    await requireAdmin();
    const outcome = await run();
    // Later days regenerate in the background (several seconds a day; the client runs one action at a time, so
    // waiting froze the page). Queued now, so the refreshed page already shows it; `after` keeps the function
    // alive until it's done.
    const request = outcome.regenerate;
    if (request) {
      const done = enqueueRegeneration(request, () => regenerate(request));
      after(() => done);
    }
    refresh();
    return { ok: outcome.message };
  } catch (error) {
    if (error instanceof AdminError) return { error: error.message };
    // The details (a database error's message carries its SQL) stay in the server log (step 26).
    console.error("admin action failed", error);
    return { error: UNEXPECTED };
  }
}

export async function loginAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const password = form.get("password");
  if (typeof password !== "string" || !password) return { error: "Type the password." };
  const result = await logIn(password);
  if (!result.ok) return { error: result.message };
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await logOut();
  redirect("/admin/login");
}

export async function approveAction(_prev: ActionState, form: FormData) {
  return guarded(() => approvePuzzle(int(form, "puzzleId")));
}

export async function unapproveAction(_prev: ActionState, form: FormData) {
  return guarded(() => unapprovePuzzle(int(form, "puzzleId")));
}

export async function discardAction(_prev: ActionState, form: FormData) {
  return guarded(() => discardPuzzle(int(form, "puzzleId")));
}

export async function renameAction(_prev: ActionState, form: FormData) {
  return guarded(() =>
    renameRoom(int(form, "puzzleId"), int(form, "room"), { nameEsCl: form.get("nameEsCl"), nameEn: form.get("nameEn") }),
  );
}

export async function applyRerollAction(_prev: ActionState, form: FormData) {
  const key = form.get("categoryKey");
  return guarded(() => {
    if (typeof key !== "string" || !key) throw new AdminError("bad_request", "Missing categoryKey.");
    return applyReroll(int(form, "puzzleId"), int(form, "room"), key);
  });
}

export async function approveReportAction(_prev: ActionState, form: FormData) {
  return guarded(() => approveReport(int(form, "puzzleId"), int(form, "room"), int(form, "gameId")));
}

export async function rejectReportAction(_prev: ActionState, form: FormData) {
  return guarded(() => rejectReport(int(form, "puzzleId"), int(form, "room"), int(form, "gameId")));
}

/** Reroll options for a room (no change made). */
export async function rerollOptionsAction(
  puzzleId: number,
  room: number,
  page: number,
): Promise<{ options: RerollChoice[]; poolSize: number; currentScore: number } | { error: string }> {
  try {
    await requireAdmin();
    if (![puzzleId, room, page].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= MAX_INT)) throw new AdminError("bad_request", "Bad reroll request.");
    return await rerollRoomOptions(puzzleId, room, page);
  } catch (error) {
    if (error instanceof AdminError) return { error: error.message };
    console.error("reroll options failed", error);
    return { error: UNEXPECTED };
  }
}
