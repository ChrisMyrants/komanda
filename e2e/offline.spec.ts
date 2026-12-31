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
  readAbout,
  readVersionFile,
  Site,
  storeNames,
  storedFiles,
  waitUntilStored,
} from "./offlineSite";
import { openPastGames, savedGame, title, win } from "./pastGamesPage";
import { expectReleaseNotes, openReleaseNotes } from "./releaseNotesPage";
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

test("the version and its notes are those of the code that runs", async ({
  page,
}) => {
  const [older, newer] = [await readAbout(1), await readAbout(2)];
  await visit(page);
  await openReleaseNotes(page, older);
  await expectReleaseNotes(page, older);

  // The new version is online and stored, but this opening still runs the old one.
  await site.publish(2);
  await page.reload();
  await expect.poll(async () => (await storeNames(page)).length).toBe(2);
  await waitUntilStored(page);
  await expectVersion(page, 1);
  await openReleaseNotes(page, older);
  await expectReleaseNotes(page, older);

  // Offline, and with the step in the history that the old version has left.
  await site.stop();
  await page.reload();
  await expectVersion(page, 2);
  await openReleaseNotes(page, newer);
  await expectReleaseNotes(page, newer);
  await button(page, "Back").tap();
  await expect(button(page, "Start game")).toBeVisible();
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
    for (const address of [
      "",
      "index.html",
      "?from=somewhere",
      "#part",
      "index.html#part",
      "index.html?from=somewhere#part",
    ]) {
      // Away first: from one # part to another, the browser would load nothing.
      await next.goto("about:blank");
      await next.goto(site.url + address);
      await expect(button(next, "Start game")).toBeVisible();
    }
    await startGameHere(next);
  });
}

test("a new version is not taken from what the browser still has", async ({
  page,
}) => {
  // As on GitHub Pages, so the browser keeps the page of version 1 outside our stores too.
  site.maxAge = 600;
  await visit(page);
  await site.publish(2);
  await page.reload();
  await expectVersion(page, 1);
  await expect.poll(async () => (await storeNames(page)).length).toBe(2);
  await waitUntilStored(page);
  await page.reload();
  await expectVersion(page, 2);
});

test("a version that activates leaves alone the one that is downloading", async ({
  page,
}) => {
  const update = () =>
    page.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration())?.update();
    });
  const states = () =>
    page.evaluate(async () => {
      const found = await navigator.serviceWorker.getRegistration();
      return [found?.installing, found?.waiting, found?.active].map(
        (version) => version?.state,
      );
    });

  await visit(page);
  const [first] = await storeNames(page);
  await page.reload();
  // Version 1 is busy with this request, so version 2 has to wait.
  let answerRequest = () => {};
  site.answers.set("slow", {
    after: new Promise((resolve) => (answerRequest = resolve)),
  });
  await page.evaluate(() => void fetch("slow"));
  await expect.poll(() => site.answered.length).toBe(1);
  await site.publish(2);
  await update();
  await expect.poll(states).toEqual([undefined, "installed", "activated"]);

  let finishDownload = () => {};
  site.answers.set("icon-512.png", {
    after: new Promise((resolve) => (finishDownload = resolve)),
  });
  await site.publish(3);
  await update();
  await expect.poll(() => site.answered.length).toBe(2);
  const names = await storeNames(page);
  expect(names).toHaveLength(3);

  // Now version 2 activates, while version 3 is still downloading.
  answerRequest();
  await expect.poll(states).toEqual(["installing", undefined, "activated"]);
  // Time in which it could delete something.
  await page.waitForTimeout(500);
  expect(await storeNames(page)).toContain(names[2]);

  finishDownload();
  await waitUntilStored(page);
  // In the end, only the newest and the one before it are left.
  await expect.poll(() => storeNames(page)).toEqual(names.slice(1));
  expect(names[1]).not.toBe(first);
  await site.stop();
  await page.reload();
  await expectVersion(page, 3);
  await expect(button(page, "Start game")).toBeVisible();
});

test("a version whose files disappear during the download is not used", async ({
  page,
}) => {
  await visit(page);
  const before = await storeNames(page);
  let finishDownload = () => {};
  site.answers.set("icon-512.png", {
    after: new Promise((resolve) => (finishDownload = resolve)),
  });
  await site.publish(2);
  await page.reload();
  await expect.poll(() => site.answered.length).toBe(1);
  const newer = await page.evaluateHandle(async () => {
    const found = await navigator.serviceWorker.getRegistration();
    return found!.installing!;
  });
  const [name] = (await storeNames(page)).filter((n) => !before.includes(n));
  await page.evaluate((name) => caches.delete(name), name);
  finishDownload();
  await expect
    .poll(() => newer.evaluate(({ state }) => state))
    .toBe("redundant");
  expect(await storeNames(page)).toEqual(before);

  // The next opening tries again.
  await page.reload();
  await expectVersion(page, 1);
  await expect.poll(async () => (await storeNames(page)).length).toBe(2);
  await waitUntilStored(page);
  await site.stop();
  await page.reload();
  await expectVersion(page, 2);
});

test.describe("stored files that disappear are stored again", () => {
  /** Deletes the stored files whose address ends like this. */
  function lose(page: Page, end: string) {
    return page.evaluate(async (end) => {
      for (const name of await caches.keys()) {
        const store = await caches.open(name);
        for (const request of await store.keys()) {
          if (request.url.endsWith(end)) await store.delete(request);
        }
      }
    }, end);
  }

  test("at the next opening with a connection", async ({ page }) => {
    await visit(page);
    const all = await storedFiles(page);
    expect(all.length).toBeGreaterThan(5);

    const losses = {
      everything: () =>
        page.evaluate(async () => {
          for (const name of await caches.keys()) await caches.delete(name);
        }),
      page: () => lose(page, "/komanda/"),
      script: () => lose(page, ".js"),
    };
    for (const [what, loseFiles] of Object.entries(losses)) {
      await test.step(what, async () => {
        await site.publish(1);
        await loseFiles();
        expect((await storedFiles(page)).length).toBeLessThan(all.length);
        await page.reload();
        await expectVersion(page, 1);
        await expect(button(page, "Start game")).toBeVisible();
        await expect.poll(() => storedFiles(page)).toEqual(all);

        await site.stop();
        await page.reload();
        await expectVersion(page, 1);
        await expect(button(page, "Start game")).toBeVisible();
      });
    }
  });

  test("without delaying the page or a save", async ({ page }) => {
    await visit(page);
    const all = await storedFiles(page);
    let finishDownload = () => {};
    site.answers.set("icon-512.png", {
      after: new Promise((resolve) => (finishDownload = resolve)),
    });
    await lose(page, ".png");
    await page.reload();
    await expect.poll(() => site.answered.length).toBe(1);

    await startGameHere(page);
    await tapTimes(page, "Anna loses 1", 1);
    // A second opening during the repair does no harm, and does not repeat it.
    await page.reload();
    await expectLife(page, "Anna", 39);
    expect(site.answered).toHaveLength(1);
    finishDownload();
    await expect.poll(() => storedFiles(page)).toEqual(all);
  });

  // Without its page, a repair could take the new one. Without its script, the stored page
  // could open but not work.
  for (const [what, end] of [
    ["page", "/komanda/"],
    ["script", ".js"],
  ]) {
    test(`but never with files of a newer version: ${what}`, async ({
      page,
    }) => {
      await visit(page);
      const oldWorker = await readVersionFile(1, "sw.js");
      await lose(page, end);
      const left = await storedFiles(page);

      // The server has the new files already, but not yet the new list of them.
      await site.publish(2);
      site.answers.set("sw.js", {
        status: 200,
        type: "text/javascript",
        text: oldWorker,
      });
      await page.reload();
      await expectVersion(page, 2);
      await expect(button(page, "Start game")).toBeVisible();
      // Time in which it could store something.
      await page.waitForTimeout(1000);
      expect(await storedFiles(page)).toEqual(left);

      // The normal update takes over.
      site.answers.clear();
      await page.reload();
      await expectVersion(page, 2);
      await expect.poll(async () => (await storeNames(page)).length).toBe(2);
      await waitUntilStored(page);
      await site.stop();
      await page.reload();
      await expectVersion(page, 2);
      await expect(button(page, "Start game")).toBeVisible();
    });
  }
});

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
