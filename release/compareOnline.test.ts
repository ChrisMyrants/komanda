import { expect, test } from "vitest";
import { compareOnline, LIMIT } from "./compareOnline.ts";

const ADDRESS = "https://example.com/komanda/";

type Site = Record<string, string | number>;

function build(version: string): Record<string, string> {
  return {
    "index.html": `page ${version}`,
    "sw.js": `list ${version}`,
    [`assets/index-${version}.js`]: `code ${version}`,
    "icon.png": "icon",
  };
}

/** What a server gives for a build: a page at the folder too, and 404 for the rest. */
function site(files: Record<string, string>): Site {
  return { ...files, "": files["index.html"] };
}

/** Compares the build "new" with these sites, one for each round. The last one stays. */
async function compare(
  sites: Site[],
  { tested = build("new"), address = ADDRESS } = {},
) {
  const encoder = new TextEncoder();
  const files = new Map(
    Object.entries(tested).map(([path, text]) => [path, encoder.encode(text)]),
  );
  let time = 1000;
  let round = 0;
  const asked: string[] = [];
  const pauses: (readonly string[])[] = [];
  const result = compareOnline(files, address, {
    fetch: async (url) => {
      asked.push(url);
      expect(url.startsWith(ADDRESS)).toBe(true);
      const online = sites[Math.min(round, sites.length - 1)];
      const answer = online[url.slice(ADDRESS.length)] ?? 404;
      if (answer === 0) throw new Error("cut off");
      return typeof answer === "number"
        ? new Response("Not found", { status: answer })
        : new Response(answer);
    },
    pause: async (problems) => {
      pauses.push(problems);
      time += 60_000;
      round += 1;
    },
    now: () => time,
  });
  return { result, asked, pauses };
}

test("asks for every file of the build, and for the folder", async () => {
  const { result, asked, pauses } = await compare([site(build("new"))]);
  await result;
  expect(asked.sort()).toEqual(
    ["", "assets/index-new.js", "icon.png", "index.html", "sw.js"].map(
      (path) => ADDRESS + path,
    ),
  );
  expect(pauses).toEqual([]);
});

test("the address may miss its last slash", async () => {
  const { result } = await compare([site(build("new"))], {
    address: ADDRESS.slice(0, -1),
  });
  await expect(result).resolves.toBeUndefined();
});

test("waits until the new files are there", async () => {
  const old = site(build("old"));
  const mixed = { ...site(build("new")), "sw.js": "list old" };
  const { result, pauses } = await compare([
    old,
    old,
    mixed,
    site(build("new")),
  ]);
  await result;
  expect(pauses).toHaveLength(3);
  expect(pauses[2]).toEqual(["sw.js (other content)"]);
});

test("all files must be right in the same round", async () => {
  const good = site(build("new"));
  const { result, pauses } = await compare([
    { ...good, "sw.js": "list old" },
    { ...good, "icon.png": "old icon" },
    good,
  ]);
  await result;
  expect(pauses).toHaveLength(2);
});

test("an old version that is complete fails, after the limit", async () => {
  const { result, pauses } = await compare([site(build("old"))]);
  await expect(result).rejects.toThrow(
    "The files online are not the tested ones: index.html (other content), " +
      "sw.js (other content), assets/index-new.js (error 404), " +
      "the page itself (other content)",
  );
  expect(pauses).toHaveLength(LIMIT / 60_000);
});

test.each<[string, string, string | number, string]>([
  ["other content", "icon.png", "icom", "icon.png (other content)"],
  ["a part of the file", "icon.png", "ico", "icon.png (other content)"],
  ["more than the file", "icon.png", "icon2", "icon.png (other content)"],
  ["no file", "icon.png", 404, "icon.png (error 404)"],
  ["an error of the server", "sw.js", 503, "sw.js (error 503)"],
  ["no answer", "sw.js", 0, "sw.js (no answer: cut off)"],
  ["another list", "sw.js", "list", "sw.js (other content)"],
  ["another page at the folder", "", "page", "the page itself (other content)"],
  ["another index.html", "index.html", "page", "index.html (other content)"],
])("one wrong file fails and is named: %s", async (_, path, answer, name) => {
  const wrong = { ...site(build("new")), [path]: answer };
  const { result } = await compare([wrong]);
  await expect(result).rejects.toThrow(`not the tested ones: ${name}`);
});

test.each(["index.html", "sw.js"])(
  "a build without %s is no build",
  async (path) => {
    const tested = build("new");
    delete tested[path];
    const { result, asked } = await compare([site(build("new"))], { tested });
    await expect(result).rejects.toThrow(`The tested build has no ${path}`);
    expect(asked).toEqual([]);
  },
);
