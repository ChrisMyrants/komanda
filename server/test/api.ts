import { createTestHarness } from "wrangler";
import type { Game } from "../../src/game/game";
import { sampleNewGame, sampleWin } from "../../src/game/testGame";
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

/** SHA-256 as hexadecimal text, written apart from the server to check its work. */
export async function hashOf(key: string): Promise<string> {
  const bytes = new TextEncoder().encode(key);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** Everything in our tables, as text. */
export async function everythingStored(): Promise<string> {
  const db = await database();
  const tables = await db
    // Names with "_cf_" belong to Cloudflare, and nobody else may read them.
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\'",
    )
    .all<{ name: string }>();
  const content = await Promise.all(
    tables.results.map(({ name }) =>
      db.prepare(`SELECT * FROM "${name}"`).all(),
    ),
  );
  return JSON.stringify(content.map(({ results }) => results));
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

export interface Answer {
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

/** What a phone sends. It can also be wrong, so that the tests can send that too. */
export interface Sent {
  readonly revision: unknown;
  readonly version: unknown;
  readonly game: unknown;
  readonly note?: unknown;
}

/** A finished game. It needs only its end, because the server does not check the rules. */
export function finishedGame(id: string, changes: Partial<Game> = {}): Game {
  return {
    ...sampleNewGame({ id }),
    startingLife: 40,
    events: [sampleWin()],
    ...changes,
  };
}

export function sent(id: string, changes: Partial<Sent> = {}): Sent {
  return { revision: 1, version: 1, game: finishedGame(id), ...changes };
}

/** What a phone gets for a game that was sent, and for a deleted one. */
export function changeOf(id: string, change: number, game: Sent) {
  return { id, change, ...game };
}

export function markerOf(id: string, change: number) {
  return { id, change, deleted: true };
}

export function answerWith(
  changes: readonly unknown[],
  last: number,
  more = false,
): Answer {
  return { status: 200, body: { changes, last, more } };
}

export function gamePath(id: string): string {
  return `/games/${encodeURIComponent(id)}`;
}

/** Getting games needs no phone key. */
function groupHeader(keys: Keys): Record<string, string> {
  return { Authorization: `Bearer ${keys.group}` };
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
    putGame: (keys: Keys, id: string, body: Sent = sent(id)) =>
      sender("PUT", gamePath(id), headersOf(keys), JSON.stringify(body)),
    deleteGame: (keys: Keys, id: string) =>
      sender("DELETE", gamePath(id), headersOf(keys)),
    getChanges: (keys: Keys, after: number) =>
      sender("GET", `/games?after=${after}`, groupHeader(keys)),
  };
}

export const {
  makeGroup,
  deleteGroup,
  changeMaker,
  putGame,
  deleteGame,
  getChanges,
} = requestsWith(send);
export const overlapping = requestsWith(sendDirectly);
