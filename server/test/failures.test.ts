import { afterEach, expect, test, vi } from "vitest";
import { createTestHarness } from "wrangler";
import worker from "../src/index";
import { headersOf, newKeys, sent } from "./api";

const keys = newKeys();
const origin = "https://chrismyrants.github.io";
const requests = [
  ["GET", "/health"],
  ["POST", "/groups"],
  ["PUT", "/group/maker"],
  ["DELETE", "/group"],
  ["GET", "/games?after=0"],
  ["PUT", "/games/game-1"],
  ["DELETE", "/games/game-1"],
] as const;

function init(method: string) {
  return {
    method,
    headers: { ...headersOf(keys), Origin: origin },
    ...(method === "POST" || method === "PUT"
      ? // Both bodies in one: each request takes the fields that it knows.
        {
          body: JSON.stringify({
            recoveryCode: keys.recovery,
            ...sent("game-1"),
          }),
        }
      : {}),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

/** A database that fails a moment later, and tells a secret in its message. */
function failingDatabase() {
  const fail = vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    throw new Error(`Secret detail about ${keys.group}`);
  });
  const statement = {
    bind: () => statement,
    run: fail,
    all: fail,
    first: fail,
  };
  return { prepare: () => statement, batch: fail, fail };
}

// Calls the code of the server directly, because a real database does not fail on request.
// It notices a query that nobody waits for: the answer would come before the failure.
test.each(requests)(
  "answers %s %s without details if the database fails",
  async (method, path) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const database = failingDatabase();

    const response = await worker.fetch(
      new Request(`http://localhost${path}`, init(method)) as Parameters<
        typeof worker.fetch
      >[0],
      { DB: database as unknown as D1Database },
    );

    expect(database.fail).toHaveBeenCalled();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "server-error" });
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(origin);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(log.mock.calls).toEqual([
      ["A request failed because of a problem in the server."],
    ]);
  },
);

test("answers in the same way in the real runtime, without any database", async () => {
  const broken = createTestHarness({
    workers: [
      {
        config: {
          name: "without-database",
          main: "server/src/index.ts",
          compatibility_date: "2026-12-17",
          send_metrics: false,
        },
      },
    ],
  });
  try {
    await broken.listen();
    for (const [method, path] of requests) {
      const response = await broken.fetch(path, init(method));

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: "server-error" });
    }
  } finally {
    await broken.close();
  }
});
