import { DateNotAllowedError } from "@/lib/dev/date-override";
import { RunRuleError } from "@/lib/runs/rules";

export { isMode, isUuid } from "./validate";

/**
 * Helpers shared by the API routes. Every error answers `{ error: { code, message } }` with a 4xx, or a plain
 * `internal` 500 that never carries the error's details (stack, SQL): those only go to the server log.
 */

export const errorResponse = (status: number, code: string, message: string, headers: Record<string, string> = {}) =>
  Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store", ...headers } });

export const badRequest = (message: string) => errorResponse(400, "bad_request", message);
export const tooManyRequests = (retryAfterSeconds?: number) =>
  errorResponse(429, "rate_limited", "Too many requests, slow down", retryAfterSeconds ? { "Retry-After": String(retryAfterSeconds) } : {});
export const internalError = () => errorResponse(500, "internal", "Something went wrong");

/** The largest JSON body any game endpoint accepts: the biggest real one (an answer) is about 200 bytes. */
export const MAX_BODY_BYTES = 2048;

/** A JSON object body, or the response refusing it (415 not JSON, 413 too large, 400 malformed or not an object). */
export async function readJson(request: Request): Promise<{ body: Record<string, unknown> } | { response: Response }> {
  const type = request.headers.get("content-type") ?? "";
  if (!/^application\/json\b/i.test(type.trim())) {
    return { response: errorResponse(415, "unsupported_media_type", "Send the body as application/json") };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return { response: errorResponse(413, "body_too_large", `The body must be at most ${MAX_BODY_BYTES} bytes`) };
  const text = await readText(request, MAX_BODY_BYTES);
  if (text === null) return { response: errorResponse(413, "body_too_large", `The body must be at most ${MAX_BODY_BYTES} bytes`) };
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { response: badRequest("The body isn't valid JSON") };
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return { response: badRequest("Expected a JSON object") };
  return { body: body as Record<string, unknown> };
}

/** The body as text, or null once it passes `max` bytes (stops reading there, whatever Content-Length said). */
async function readText(request: Request, max: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** A known refusal as its response; anything else is logged and answered with a bare 500. */
export function errorToResponse(error: unknown, route: string): Response {
  if (error instanceof RunRuleError) return errorResponse(error.status, error.code, error.message);
  if (error instanceof DateNotAllowedError) return errorResponse(400, "date_not_allowed", error.message);
  console.error(`[api] ${route} failed`, error);
  return internalError();
}

/** Wraps a route handler so no exception (a database outage, a bug) reaches the client as anything but a plain 500. */
export function apiRoute<A extends unknown[]>(route: string, handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      return errorToResponse(error, route);
    }
  };
}

/** A per-player answer: never cached. */
export const playerJson = (value: unknown) => Response.json(value, { headers: { "Cache-Control": "private, no-store" } });
