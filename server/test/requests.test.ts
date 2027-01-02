import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  deleteGroup,
  done,
  everythingStored,
  finishedGame,
  getChanges,
  headersOf,
  makeGroup,
  newKey,
  newKeys,
  refused,
  send,
  sent,
  server,
  startServer,
} from "./api";

beforeAll(startServer);
afterAll(() => server.close());

const notValid = refused(400, "not-valid");
const tooLarge = refused(413, "too-large");

const routes = [
  ["POST", "/groups"],
  ["PUT", "/group/maker"],
  ["DELETE", "/group"],
] as const;
const routesWithBody = routes.slice(0, 2);

async function countGroups(): Promise<number | null> {
  const env = await server.getWorker<{ DB: D1Database }>().getEnv();
  return env.DB.prepare("SELECT count(*) AS n FROM groups").first<number>("n");
}

const valid = newKey();
const wrongKeys = [
  ["empty", ""],
  ["too short", valid.slice(1)],
  ["too long", `${valid}A`],
  ["with a character of plain base64", `+${valid.slice(1)}`],
  ["with padding", `${valid}=`],
  ["with an impossible last character", `${valid.slice(0, 42)}B`],
  ["with a letter outside ASCII", `é${valid.slice(1)}`],
] as const;

describe.each(routes)("%s %s", (method, path) => {
  const keys = newKeys();
  const body =
    method === "DELETE"
      ? undefined
      : JSON.stringify({ recoveryCode: keys.recovery });

  test.each(["Authorization", "Komanda-Phone"])(
    "refuses a request without %s",
    async (name) => {
      const headers = headersOf(keys);
      delete headers[name];
      const before = await countGroups();

      expect(await send(method, path, headers, body)).toEqual(notValid);
      expect(await countGroups()).toBe(before);
    },
  );

  test.each(wrongKeys)("refuses a key that is %s", async (_, key) => {
    const before = await countGroups();

    for (const wrong of [
      { ...headersOf(keys), Authorization: `Bearer ${key}` },
      { ...headersOf(keys), "Komanda-Phone": key },
    ]) {
      expect(await send(method, path, wrong, body)).toEqual(notValid);
    }
    expect(await countGroups()).toBe(before);
  });

  test.each(["", "Basic ", "Bearer  ", "Bearer x "])(
    "refuses a group code after %j",
    async (before) => {
      const headers = {
        ...headersOf(keys),
        Authorization: `${before}${keys.group}`,
      };
      expect(await send(method, path, headers, body)).toEqual(notValid);
    },
  );

  test("refuses a body of more than 1 KB", async () => {
    const before = await countGroups();
    const padded = (body ?? "").padEnd(1025);

    expect(await send(method, path, headersOf(keys), padded)).toEqual(tooLarge);
    expect(
      await send(method, path, headersOf(keys), "x".repeat(3_000_000)),
    ).toEqual(tooLarge);
    expect(await countGroups()).toBe(before);
  });

  test("refuses a large body that does not say its size", async () => {
    const before = await countGroups();
    const bytes = new TextEncoder().encode((body ?? "").padEnd(1025));
    // Each part alone is below the limit.
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 700));
        controller.enqueue(bytes.slice(700));
        controller.close();
      },
    });

    expect(await send(method, path, headersOf(keys), stream)).toEqual(tooLarge);
    expect(await countGroups()).toBe(before);
  });
});

describe.each(routesWithBody)("the body of %s %s", (method, path) => {
  test.each<readonly [string, string | undefined]>([
    ["nothing", undefined],
    ["no JSON", "{"],
    ["null", "null"],
    ["text", `"${valid}"`],
    ["a list", `["${valid}"]`],
    ["no recovery code", "{}"],
    ["a number", '{"recoveryCode":1}'],
    ["a list as the code", `{"recoveryCode":["${valid}"]}`],
    ...wrongKeys.map(
      ([name, key]) =>
        [
          `a key that is ${name}`,
          JSON.stringify({ recoveryCode: key }),
        ] as const,
    ),
  ])("is refused with %s", async (_, body) => {
    const before = await countGroups();

    expect(await send(method, path, headersOf(newKeys()), body)).toEqual(
      notValid,
    );
    expect(await countGroups()).toBe(before);
  });
});

test("accepts a body of exactly 1 KB", async () => {
  const keys = newKeys();
  const body = JSON.stringify({ recoveryCode: keys.recovery }).padEnd(1024);

  expect(await send("POST", "/groups", headersOf(keys), body)).toEqual(done);
});

test.each([
  ["GET", "/group"],
  ["POST", "/group"],
  ["PUT", "/groups"],
  ["DELETE", "/groups"],
  ["DELETE", "/group/"],
  ["POST", "/group/maker"],
])("answers %s %s with not-found", async (method, path) => {
  const keys = newKeys();
  await makeGroup(keys);

  expect(await send(method, path, headersOf(keys))).toEqual(
    refused(404, "not-found"),
  );
  expect(await deleteGroup(keys)).toEqual(done);
});

/** A group with one game, so that a refused request could change something. */
async function groupWithGame() {
  const keys = newKeys();
  await makeGroup(keys);
  await send("PUT", "/games/game-1", headersOf(keys), bodyOf("game-1"));
  return keys;
}

function bodyOf(id: string, changes: Parameters<typeof sent>[1] = {}): string {
  return JSON.stringify(sent(id, changes));
}

describe.each([
  ["GET", "/games?after=0", ["Authorization"]],
  ["PUT", "/games/game-1", ["Authorization", "Komanda-Phone"]],
  ["DELETE", "/games/game-1", ["Authorization", "Komanda-Phone"]],
] as const)("the keys of %s %s", (method, path, names) => {
  const body = method === "PUT" ? bodyOf("game-1", { revision: 2 }) : undefined;

  test.each(names)("are refused without a correct %s", async (name) => {
    const keys = await groupWithGame();
    const before = await everythingStored();
    const headers = headersOf(keys);

    for (const [, key] of wrongKeys) {
      const value = name === "Authorization" ? `Bearer ${key}` : key;
      expect(
        await send(method, path, { ...headers, [name]: value }, body),
      ).toEqual(notValid);
    }
    delete headers[name];
    expect(await send(method, path, headers, body)).toEqual(notValid);

    expect(await everythingStored()).toBe(before);
  });
});

test("DELETE /games/:id refuses a body of more than 1 KB", async () => {
  const keys = await groupWithGame();
  const before = await everythingStored();

  expect(
    await send("DELETE", "/games/game-1", headersOf(keys), "x".repeat(1025)),
  ).toEqual(tooLarge);
  expect(await everythingStored()).toBe(before);
});

describe("a wrong body of PUT /games/:id", () => {
  const game = finishedGame("game-1");
  const event = game.events[0];

  test.each<readonly [string, string | undefined]>([
    ["nothing", undefined],
    ["no JSON", "{"],
    ["null", "null"],
    ["a list", "[]"],
    ["no game", '{"revision":2,"version":1}'],
    ["a damaged game", bodyOf("game-1", { game: { ...game, players: "Zoë" } })],
    [
      "an unknown event",
      bodyOf("game-1", {
        game: { ...game, events: [{ ...event, type: "x" }] },
      }),
    ],
    [
      "a game that is not finished",
      bodyOf("game-1", { game: { ...game, events: [] } }),
    ],
    ["another ID than the address", bodyOf("game-2", { revision: 2 })],
    ...[undefined, null, 0, -1, 1.5, "2", 2 ** 53].map(
      (revision) =>
        [`the revision ${revision}`, bodyOf("game-1", { revision })] as const,
    ),
    ...[undefined, null, 0, 2, "1"].map(
      (version) =>
        [
          `the version ${JSON.stringify(version)}`,
          bodyOf("game-1", { revision: 2, version }),
        ] as const,
    ),
    ...[null, 1, ["a"], "a".repeat(501)].map(
      (note) =>
        [
          `the note ${JSON.stringify(note).slice(0, 10)}`,
          bodyOf("game-1", { revision: 2, note }),
        ] as const,
    ),
    // JSON reads this as Infinity, which cannot be written again.
    ...["startedAt", "startingLife", "time"].map(
      (name) =>
        [
          `an endless ${name}`,
          bodyOf("game-1", { revision: 2 }).replace(
            new RegExp(`"${name}":\\d+`),
            `"${name}":1e999`,
          ),
        ] as const,
    ),
  ])("is refused with %s", async (_, body) => {
    const keys = await groupWithGame();
    const before = await everythingStored();

    expect(await send("PUT", "/games/game-1", headersOf(keys), body)).toEqual(
      notValid,
    );
    expect(await everythingStored()).toBe(before);
  });
});

describe("the size of a game", () => {
  const maxBytes = 1_500_000;

  test("can be exactly 1.5 MB of bytes, and not one more", async () => {
    const keys = await groupWithGame();
    const body = bodyOf("game-1", { revision: 2, note: "ë" });
    // "ë" has one character and two bytes.
    const full = body.padEnd(maxBytes - 1);

    expect(
      await send("PUT", "/games/game-1", headersOf(keys), `${full} `),
    ).toEqual(tooLarge);
    expect(
      await send(
        "PUT",
        "/games/game-1",
        headersOf(keys),
        "x".repeat(4_000_000),
      ),
    ).toEqual(tooLarge);
    expect(await getChanges(keys, 1)).toMatchObject({ body: { last: 1 } });
    expect(await send("PUT", "/games/game-1", headersOf(keys), full)).toEqual(
      done,
    );
  });

  test("is checked again when its numbers become longer", async () => {
    const keys = await groupWithGame();
    const event =
      '{"id":"","time":1e20,"type":"life-change","playerId":"","amount":1e20}';
    const body = bodyOf("game-1", { revision: 2 }).replace(
      '"events":[',
      `"events":[${`${event},`.repeat(20_000)}`,
    );
    expect(body.length).toBeLessThan(maxBytes);

    expect(await send("PUT", "/games/game-1", headersOf(keys), body)).toEqual(
      tooLarge,
    );
  });
});

describe("the ID in the address", () => {
  test.each([
    "a/b",
    "../group",
    "a?b#c",
    "100%",
    "%2F",
    "a b+c",
    "Zoë 🎲",
    "'; DROP TABLE games; --",
    "\u0000",
    "x".repeat(100),
  ])("can be %j", async (id) => {
    const keys = newKeys();
    await makeGroup(keys);
    const path = `/games/${encodeURIComponent(id)}`;

    expect(await send("PUT", path, headersOf(keys), bodyOf(id))).toEqual(done);
    expect(await getChanges(keys, 0)).toMatchObject({
      body: { changes: [{ id, game: { id } }] },
    });
    expect(await send("DELETE", path, headersOf(keys))).toEqual(done);
    expect(await getChanges(keys, 0)).toMatchObject({
      body: { changes: [{ id, deleted: true }] },
    });
  });

  test.each([
    ["too long", "x".repeat(101), notValid],
    ["with half a percent sign", "%2", notValid],
    ["with bytes that are no text", "%ff", notValid],
    ["empty", "", refused(404, "not-found")],
    ["with a plain slash", "a/b", refused(404, "not-found")],
  ])("is refused when it is %s", async (_, id, refusal) => {
    const keys = newKeys();
    await makeGroup(keys);

    for (const method of ["PUT", "DELETE"]) {
      const body = method === "PUT" ? bodyOf(id) : undefined;
      expect(await send(method, `/games/${id}`, headersOf(keys), body)).toEqual(
        refusal,
      );
    }
    expect(await getChanges(keys, 0)).toMatchObject({ body: { last: 0 } });
  });
});

test.each([
  "",
  "?after=",
  "?after=-1",
  "?after=1.5",
  "?after=1e3",
  "?after=0x1",
  "?after=%201",
  "?after=a",
  "?after=9007199254740992",
  "?after=0&after=1",
])("GET /games%s is refused", async (query) => {
  const keys = await groupWithGame();

  expect(await send("GET", `/games${query}`, headersOf(keys))).toEqual(
    notValid,
  );
});
