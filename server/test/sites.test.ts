import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { headersOf, newKeys, server, startServer } from "./api";

beforeAll(startServer);
afterAll(() => server.close());

const allowed = [
  "https://chrismyrants.github.io",
  "http://localhost",
  "http://localhost:5173",
  "http://localhost:4173",
];
const notAllowed = [
  "https://example.com",
  "http://chrismyrants.github.io",
  "https://chrismyrants.github.io.example.com",
  "https://other.github.io",
  "https://chrismyrantsxgithub.io",
  "http://localhost.example.com",
  "http://localhost:5173.example.com",
  "http://notlocalhost",
  "null",
];

/** Every header with a permission for a site. */
function permissions(headers: {
  forEach(callback: (value: string, name: string) => void): void;
}): Record<string, string> {
  const found: Record<string, string> = {};
  headers.forEach((value, name) => {
    if (name.startsWith("access-control-")) found[name] = value;
  });
  return found;
}

describe("the question before a request", () => {
  function ask(origin: string) {
    return server.fetch("/group/maker", {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "PUT",
        "Access-Control-Request-Headers":
          "authorization,content-type,komanda-phone",
      },
    });
  }

  test.each(allowed)("gets a permission for %s", async (origin) => {
    const response = await ask(origin);

    expect(response.status).toBe(204);
    expect(permissions(response.headers)).toEqual({
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET, POST, PUT, DELETE",
      "access-control-allow-headers":
        "Authorization, Komanda-Phone, Content-Type",
    });
    expect(response.headers.get("Vary")).toBe("Origin");
  });

  test.each(notAllowed)("gets none for %s", async (origin) => {
    const response = await ask(origin);

    expect(permissions(response.headers)).toEqual({});
    expect(response.headers.get("Vary")).toBe("Origin");
  });
});

/** One request for each kind of answer: done, refused and unknown. */
const requests = [
  ["GET", "/health", 200],
  ["DELETE", "/group", 401],
  ["POST", "/groups", 400],
  ["GET", "/games?after=0", 401],
  ["DELETE", "/games/game-1", 401],
  ["GET", "/nothing", 404],
] as const;

describe.each(requests)("the answer to %s %s", (method, path, status) => {
  function request(origin?: string) {
    return server.fetch(path, {
      method,
      headers: {
        ...headersOf(newKeys()),
        ...(origin === undefined ? {} : { Origin: origin }),
      },
    });
  }

  test.each(allowed)("can be read by %s", async (origin) => {
    const response = await request(origin);

    expect(response.status).toBe(status);
    expect(permissions(response.headers)).toEqual({
      "access-control-allow-origin": origin,
    });
  });

  test.each([...notAllowed, undefined])(
    "has no permission for %s",
    async (origin) => {
      const response = await request(origin);

      expect(response.status).toBe(status);
      expect(permissions(response.headers)).toEqual({});
    },
  );

  test("is not stored, and depends on the site", async () => {
    const response = await request();

    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Vary")).toBe("Origin");
  });
});
