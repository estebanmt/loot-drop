// IGDB v4 client, adapted from game-grid (src/lib/igdb/client.ts): Twitch client-credentials token,
// throttled to IGDB's 4 requests/second, retried on 429/5xx, keyset pagination by id.

const TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const API_URL = "https://api.igdb.com/v4";

/** IGDB allows 4 requests per second per client; stay just under it. */
const MIN_REQUEST_INTERVAL_MS = 260;
const MAX_RETRIES = 5;
/** Maximum page size accepted by IGDB. */
export const IGDB_PAGE_SIZE = 500;

let cachedToken: { value: string; expiresAt: number } | undefined;
let lastRequestAt = 0;
let requestCount = 0;

/** Requests made by this process so far (for sync reports). */
export const igdbRequestCount = () => requestCount;

function getCredentials() {
  const clientId = process.env.IGDB_CLIENT_ID;
  const clientSecret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("IGDB_CLIENT_ID and IGDB_CLIENT_SECRET must be set");
  }
  return { clientId, clientSecret };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  const { clientId, clientSecret } = getCredentials();
  const url = new URL(TOKEN_URL);
  url.search = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
  }).toString();

  const res = await fetch(url, { method: "POST" });
  if (!res.ok) throw new Error(`Twitch token request failed: ${res.status}`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
  return cachedToken.value;
}

/** Runs an Apicalypse query against an IGDB endpoint, throttled and retried on 429/5xx. */
export async function igdbQuery<T>(endpoint: string, body: string): Promise<T[]> {
  const { clientId } = getCredentials();

  for (let attempt = 0; ; attempt++) {
    const wait = lastRequestAt + MIN_REQUEST_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    requestCount++;

    let res: Response;
    try {
      res = await fetch(`${API_URL}/${endpoint}`, {
        method: "POST",
        headers: {
          "Client-ID": clientId,
          Authorization: `Bearer ${await getAccessToken()}`,
          Accept: "application/json",
        },
        body,
      });
    } catch (error) {
      // Network-level failure (DNS, reset, timeout): retry like a 5xx.
      if (attempt >= MAX_RETRIES) throw error;
      await sleep(500 * 2 ** attempt);
      continue;
    }

    if (res.ok) return (await res.json()) as T[];

    if (res.status === 401 && attempt === 0) {
      cachedToken = undefined; // token revoked or expired early
      continue;
    }
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= MAX_RETRIES) {
      throw new Error(`IGDB ${endpoint} failed: ${res.status} ${await res.text()}\n${body}`);
    }
    await sleep(500 * 2 ** attempt);
  }
}

/**
 * Keyset pagination (`id > last`) over an endpoint; avoids IGDB's offset limits.
 * `where` must not include a trailing semicolon.
 */
export async function* paginateById<T extends { id: number }>(
  endpoint: string,
  fields: string,
  where?: string,
): AsyncGenerator<T[]> {
  let lastId = 0;
  while (true) {
    const conditions = [`id > ${lastId}`, where].filter(Boolean).join(" & ");
    const page = await igdbQuery<T>(
      endpoint,
      `fields ${fields}; where ${conditions}; sort id asc; limit ${IGDB_PAGE_SIZE};`,
    );
    if (page.length === 0) return;
    yield page;
    if (page.length < IGDB_PAGE_SIZE) return;
    lastId = page[page.length - 1].id;
  }
}

/** Fetches the given ids in chunks. */
export async function fetchByIds<T>(endpoint: string, fields: string, ids: number[]): Promise<T[]> {
  const results: T[] = [];
  for (let i = 0; i < ids.length; i += IGDB_PAGE_SIZE) {
    const chunk = ids.slice(i, i + IGDB_PAGE_SIZE);
    results.push(
      ...(await igdbQuery<T>(
        endpoint,
        `fields ${fields}; where id = (${chunk.join(",")}); limit ${IGDB_PAGE_SIZE};`,
      )),
    );
  }
  return results;
}
