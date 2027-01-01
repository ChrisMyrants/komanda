import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  deleteGroup,
  done,
  headersOf,
  makeGroup,
  newKey,
  newKeys,
  refused,
  send,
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
