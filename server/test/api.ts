import { createTestHarness } from "wrangler";
import worker from "../src/index";

/** The names that the server gets from wrangler.jsonc. */
interface Env {
  DB: D1Database;
}

/** The real server with an empty database in memory. Each test file has its own. */
export const server = createTestHarness({
  workers: [{ configPath: "server/wrangler.jsonc" }],
});

/** Starts the server and builds the tables with the same migrations as everywhere. */
export async function startServer(): Promise<void> {
  await server.listen();
  await server.getWorker<Env>().applyD1Migrations("DB");
}

export async function database(): Promise<D1Database> {
  return (await server.getWorker<Env>().getEnv()).DB;
}

/** Makes a key as a phone does: 32 random bytes as base64url. */
export function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export interface Keys {
  readonly group: string;
  readonly phone: string;
  readonly recovery: string;
}

/** New keys for every test, so the tests can share one database. */
export function newKeys(): Keys {
  return { group: newKey(), phone: newKey(), recovery: newKey() };
}

interface Answer {
  readonly status: number;
  readonly body: unknown;
}

export const done: Answer = { status: 200, body: { ok: true } };

export function refused(status: number, error: string): Answer {
  return { status, body: { error } };
}

export async function send(
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: string | ReadableStream<Uint8Array>,
): Promise<Answer> {
  const response = await server.fetch(path, {
    method,
    headers,
    // Node.js wants "half" for a body that is sent in parts.
    ...(body === undefined ? {} : { body, duplex: "half" }),
  });
  return { status: response.status, body: await response.json() };
}

export function headersOf(keys: Keys): Record<string, string> {
  return {
    Authorization: `Bearer ${keys.group}`,
    "Komanda-Phone": keys.phone,
  };
}

function recoveryBody(keys: Keys): string {
  return JSON.stringify({ recoveryCode: keys.recovery });
}

/**
 * Sends a request without the network, to the same code and the same database. Over the
 * network, requests arrive a little apart. This way they really overlap.
 */
async function sendDirectly(
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: string,
): Promise<Answer> {
  const request = new Request(`http://localhost${path}`, {
    method,
    headers,
    body,
  });
  const response = await worker.fetch(
    request as Parameters<typeof worker.fetch>[0],
    { DB: await database() },
  );
  return { status: response.status, body: await response.json() };
}

/** The requests of the API, with one of the two ways to send them. */
function requestsWith(sender: typeof sendDirectly) {
  return {
    makeGroup: (keys: Keys) =>
      sender("POST", "/groups", headersOf(keys), recoveryBody(keys)),
    deleteGroup: (keys: Keys) => sender("DELETE", "/group", headersOf(keys)),
    changeMaker: (keys: Keys) =>
      sender("PUT", "/group/maker", headersOf(keys), recoveryBody(keys)),
  };
}

export const { makeGroup, deleteGroup, changeMaker } = requestsWith(send);
export const overlapping = requestsWith(sendDirectly);
