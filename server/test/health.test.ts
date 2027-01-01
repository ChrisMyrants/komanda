import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestHarness } from "wrangler";

// The real server with an empty database in memory, only for this file.
const server = createTestHarness({
  workers: [{ configPath: "server/wrangler.jsonc" }],
});

beforeAll(async () => {
  await server.listen();
});

afterAll(async () => {
  await server.close();
});

test("says that the server and its database work", async () => {
  const response = await server.fetch("/health");

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
});

test.each([
  ["GET", "/"],
  ["GET", "/health/"],
  ["GET", "/healthy"],
  ["GET", "/groups"],
  ["POST", "/health"],
])("answers %s %s with not-found", async (method, path) => {
  const response = await server.fetch(path, { method });

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: "not-found" });
});
