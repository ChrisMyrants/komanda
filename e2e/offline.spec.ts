import { chromium, expect, test, type Page } from "@playwright/test";
import {
  chooseFile,
  copyFile,
  copyStatus,
  LOADED_ONE,
  saveCopy,
} from "./copiesPage";
import {
  endWith,
  expectLife,
  expectResult,
  noteField,
  tapTimes,
  waitForTaps,
} from "./gamePage";
import {
  buildVersion,
  expectVersion,
  readVersionFile,
  Site,
  storeNames,
  waitUntilStored,
} from "./offlineSite";
import { openPastGames, savedGame, title, win } from "./pastGamesPage";
import {
  button,
  expectStarted,
  fillPlayers,
  lookAtPage,
  nameField,
} from "./setupPage";

// The real script for offline use, on the built app. "Offline" means here that the server
// is gone, so every file really comes from the device.
test.use({ serviceWorkers: "allow" });

const TWO = ["Anna", "Marco"];

let site: Site;
test.beforeAll(async () => {
  await buildVersion(2);
  await buildVersion(3);
});
test.beforeEach(() => {
  site = new Site();
});
test.afterEach(() => site.stop());

async function startGameHere(page: Page) {
  await button(page, "Remove player 4").tap();
  await button(page, "Remove player 3").tap();
  await fillPlayers(page, TWO);
  await button(page, "Start game").tap();
  await expectStarted(page, TWO);
  await lookAtPage(page);
}

/** Opens the app online and waits until it is stored. */
async function visit(page: Page, version = 1) {
  await site.publish(version);
  await page.goto(site.url);
  await expectVersion(page, version);
  await waitUntilStored(page);
}

test("after one visit, everything works offline, also after closing the browser", async ({
  contextOptions,
}, testInfo) => {
  // A browser that keeps its data on the disk, like the one on a phone.
  const folder = testInfo.outputPath("browser");
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } =
    testInfo.project.use;
  const options = {
    ...contextOptions,
    viewport,
    userAgent,
    deviceScaleFactor,
    isMobile,
    hasTouch,
  };
  const online = await chromium.launchPersistentContext(folder, options);
  await visit(await online.newPage());
  await online.close();
  await site.stop();

  const offline = await chromium.launchPersistentContext(folder, options);
  try {
    const page = await offline.newPage();
    const errors: string[] = [];
    page.on("pageerror", ({ message }) => errors.push(message));
    await page.goto(site.url);
    await startGameHere(page);
    await tapTimes(page, "Anna loses 1", 3);
    await page.reload();
    await expectLife(page, "Anna", 37);
    await endWith(page, "Marco won");
    await expectResult(page, "Marco wins the game", [
      [1, "Marco"],
      [2, "Anna"],
    ]);
    await noteField(page).fill("No connection");
    await button(page, "New game").tap();
    await expect(button(page, "Start game")).toBeVisible();
    await lookAtPage(page);

    await button(page, "Statistics").tap();
    await expect(title(page)).toHaveText("Statistics");
    await expect(page.getByRole("listitem").first()).toHaveText(
      "Marco1 win in 1 gameWin rate 100%",
    );
    await lookAtPage(page);
    await button(page, "Back").tap();
    await expect(button(page, "Start game")).toBeVisible();
    await lookAtPage(page);

    await openPastGames(page);
    await expect(page.getByRole("listitem")).toHaveCount(1);
    const { text } = await saveCopy(page);
    expect(text).toContain("No connection");
    const other = savedGame("other", {
      names: ["Sara", "Luca"],
      events: [win(1)],
    });
    await chooseFile(page, copyFile([other]));
    await expect(copyStatus(page)).toHaveText(LOADED_ONE);
    await expect(page.getByRole("listitem")).toHaveCount(2);

    // The names of the loaded game are suggested in a new page.
    const next = await offline.newPage();
    await next.goto(site.url);
    await nameField(next, 1).fill("Sar");
    await expect(next.getByRole("option", { name: "Sara" })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await offline.close();
  }
});

test("a new version waits for a later opening and never changes an open game", async ({
  page,
  context,
}) => {
  await visit(page);
  await startGameHere(page);
  await tapTimes(page, "Anna loses 1", 2);
  await waitForTaps(page);
  await page.evaluate(() => Object.assign(window, { isSamePage: true }));

  // The first opening after publishing is in another tab, and takes the new version.
  await site.publish(2);
  const other = await context.newPage();
  await other.goto(site.url);
  await expectVersion(other, 1);
  await expectLife(other, "Anna", 38);
  await expect.poll(async () => (await storeNames(other)).length).toBe(2);
  await waitUntilStored(other);
  await expectVersion(other, 1);
  await expectVersion(page, 1);
  expect(await page.evaluate(() => "isSamePage" in window)).toBe(true);
  await expect(button(page, "Anna loses 1")).toBeEnabled();

  // The old script is not on the server any more. A page that was loading when the new
  // version came still gets it. (Not asked in the first tab: it was opened before anything
  // was stored, so its requests go to the server.)
  const oldScript = /assets\/[^"]+\.js/.exec(
    await readVersionFile(1, "index.html"),
  )![0];
  const received = await other.evaluate(
    async (path) => (await fetch(path)).text(),
    oldScript,
  );
  expect(received === (await readVersionFile(1, oldScript))).toBe(true);

  // The second opening has it, next to the tab with the old one.
  await other.reload();
  await expectVersion(other, 2);
  await expectLife(other, "Anna", 38);
  await tapTimes(other, "Marco loses 1", 1);
  await waitForTaps(other);

  // Offline too, and with the game as the new version saved it.
  await site.stop();
  await expectVersion(page, 1);
  await page.reload();
  await expectVersion(page, 2);
  await expectLife(page, "Anna", 38);
  await expectLife(page, "Marco", 39);
});

test("a broken download changes nothing, and a later one succeeds", async ({
  page,
}) => {
  await visit(page);
  const before = await storeNames(page);
  const oldPage = await readVersionFile(1, "index.html");
  const newScript = /assets\/[^"]+\.js/.exec(
    await readVersionFile(2, "index.html"),
  )![0];
  const problems = [
    // The connection breaks in the middle of the script.
    [newScript, "cut"],
    // A server that is slow to change still gives the page of the version before.
    ["/komanda/", { status: 200, text: oldPage }],
    ["icon-192.png", { status: 503 }],
  ] as const;

  for (const [path, answer] of problems) {
    await site.publish(2);
    site.answers.set(path, answer);
    site.answered.length = 0;
    await page.reload();
    await expectVersion(page, 1);
    await expect.poll(() => site.answered.length).toBeGreaterThan(0);
    await waitUntilStored(page);
    await expect.poll(() => storeNames(page)).toEqual(before);

    await site.stop();
    await page.reload();
    await expectVersion(page, 1);
    await expect(button(page, "Start game")).toBeVisible();
    site.answers.clear();
  }

  await site.publish(2);
  await page.reload();
  await expect.poll(async () => (await storeNames(page)).length).toBe(2);
  await waitUntilStored(page);
  await site.stop();
  await page.reload();
  await expectVersion(page, 2);
  await expect(button(page, "Start game")).toBeVisible();
});

test.describe("without a way to store the files, the app works as before", () => {
  async function expectWorks(page: Page) {
    const errors: string[] = [];
    page.on("pageerror", ({ message }) => errors.push(message));
    await page.goto(site.url);
    await startGameHere(page);
    await tapTimes(page, "Anna loses 1", 1);
    await page.reload();
    await expectLife(page, "Anna", 39);
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(errors).toEqual([]);
  }

  test("the browser cannot do it", async ({ page }) => {
    await page.addInitScript(() => {
      Reflect.deleteProperty(Navigator.prototype, "serviceWorker");
    });
    await site.publish(1);
    await expectWorks(page);
  });

  test("its script does not arrive", async ({ page }) => {
    await site.publish(1);
    site.answers.set("sw.js", { status: 404 });
    await expectWorks(page);
    expect(site.answered.length).toBeGreaterThan(0);
  });

  // "open" fails before anything is stored, and "keys" when a stored file is looked up.
  for (const method of ["open", "keys"]) {
    test(`the storage refuses "${method}"`, async ({ page }) => {
      await site.publish(1);
      const script = await readVersionFile(1, "sw.js");
      site.answers.set("sw.js", {
        status: 200,
        type: "text/javascript",
        text: `caches.${method} = () => Promise.reject(new Error("No"));\n${script}`,
      });
      await expectWorks(page);
      expect(site.answered.length).toBeGreaterThan(0);
    });
  }
});

test("only old files of this app are removed", async ({ page }) => {
  // These are there before the first visit. A page that is no app can make them.
  await site.publish(1);
  await page.goto(`${site.url}manifest.webmanifest`);
  const others = [
    "another-site",
    "komanda-of-someone-else",
    // The same app in another folder.
    "komanda-files / old",
    "komanda-files /komanda/test/ old",
  ];
  const leftover = "komanda-files /komanda/ cut-off";
  await page.evaluate(
    async (names) => {
      for (const name of names) {
        await (await caches.open(name)).put("file", new Response("Kept"));
      }
    },
    [...others, leftover],
  );

  /** Everything but what the test has made itself. */
  const ours = async () =>
    (await storeNames(page)).filter((name) => !others.includes(name));
  await page.goto(site.url);
  await waitUntilStored(page);
  const [first, ...none] = await ours();
  expect(none).toEqual([]);
  expect(first).not.toBe(leftover);

  // The version before the newest stays, for pages that are loading. Older ones go.
  let previous = first;
  for (const version of [2, 3]) {
    await site.publish(version);
    await page.reload();
    await expect.poll(async () => (await ours()).at(-1)).not.toBe(previous);
    await waitUntilStored(page);
    await expect.poll(async () => (await ours()).length).toBe(2);
    const names = await ours();
    expect(names[0]).toBe(previous);
    previous = names[1];
  }
  expect(await ours()).not.toContain(first);
  for (const name of others) {
    const kept = await page.evaluate(
      async (name) => (await (await caches.open(name)).match("file"))?.text(),
      name,
    );
    expect(kept).toBe("Kept");
  }
});

for (const base of ["/komanda/", "/"]) {
  test(`opens offline under ${base}`, async ({ page, context }) => {
    site = new Site(base);
    await visit(page);
    const scope = await page.evaluate(
      async () => (await navigator.serviceWorker.ready).scope,
    );
    expect(scope).toBe(site.url);
    await site.stop();
    const next = await context.newPage();
    for (const address of ["", "index.html", "?from=somewhere"]) {
      await next.goto(site.url + address);
      await expect(button(next, "Start game")).toBeVisible();
    }
    await startGameHere(next);
  });
}

test("the manifest is valid and has every icon in the right size", async ({
  page,
}) => {
  await site.publish(1);
  await page.goto(site.url);
  const client = await page.context().newCDPSession(page);
  const { url, errors } = await client.send("Page.getAppManifest");
  expect(errors).toEqual([]);
  expect(url).toBe(`${site.url}manifest.webmanifest`);

  const manifest = await page.evaluate(
    async (url) => (await fetch(url)).json(),
    url,
  );
  expect(manifest).toMatchObject({
    name: "komanda",
    short_name: "komanda",
    start_url: "./",
    scope: "./",
    display: "standalone",
  });
  // The screen can be turned.
  expect(manifest).not.toHaveProperty("orientation");

  const icons: { src: string; sizes: string; purpose?: string }[] =
    manifest.icons;
  expect(icons.map(({ sizes, purpose }) => [sizes, purpose])).toEqual([
    ["192x192", undefined],
    ["512x512", undefined],
    ["512x512", "maskable"],
  ]);
  const linked = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLLinkElement>("link[sizes]")].map(
      ({ rel, href, sizes }) => ({ rel, src: href, sizes: sizes.value }),
    ),
  );
  expect(linked.map(({ rel, sizes }) => [rel, sizes])).toEqual([
    ["icon", "192x192"],
    ["apple-touch-icon", "180x180"],
  ]);
  for (const { src, sizes } of [...icons, ...linked]) {
    const size = await page.evaluate(async (src) => {
      const picture = await (await fetch(src)).blob();
      const { width, height } = await createImageBitmap(picture);
      return `${picture.type} ${width}x${height}`;
    }, new URL(src, url).href);
    expect(size).toBe(`image/png ${sizes}`);
  }
});
