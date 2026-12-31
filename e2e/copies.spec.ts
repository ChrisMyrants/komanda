import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import {
  endWith,
  expectHistory,
  expectLife,
  expectResult,
  SIX,
  startGame,
  tapTimes,
} from "./gamePage";
import {
  chooseFile,
  copyFile,
  copyStatus,
  LOADED_ONE,
  problem,
  saveCopy,
  type TestFile,
} from "./copiesPage";
import {
  concession,
  deleteGame,
  draw,
  EVENING,
  expectAllFits,
  expectList,
  expectListPage,
  history,
  lifeChange,
  openDetails,
  openListWith,
  openPastGames,
  out,
  savedGame,
  standings,
  title,
  win,
} from "./pastGamesPage";
import {
  holdBackAnswers,
  keepDatabaseBusy,
  makeSavingFail,
  openHelper,
  openWithoutGame,
  putRecords,
  readDatabaseWithMarks,
} from "./savedGames";
import {
  button,
  expectNames,
  expectStarted,
  leaveGame,
  lookAtPage,
} from "./setupPage";

// The dates on the pages do not depend on where the tests run.
test.use({ timezoneId: "Europe/Rome" });

const TWO = ["Anna", "Marco"];
const OPENED_ELSEWHERE =
  "This game was opened in another tab. Changes made here are not saved.";

/** Three games, and their lines in the list. */
const THREE_GAMES = [
  savedGame("new", { events: [lifeChange(1, -3), win(2)] }),
  savedGame("old", { daysAgo: 2, events: [draw] }),
  savedGame("open", { daysAgo: 1, events: [lifeChange(2, -5)] }),
];
const NEW = "30 Dec 2026, 21:30Marco wonAnna, Marco";
const OPEN = "29 Dec 2026, 21:30Not finishedAnna, Marco";
const OLD = "28 Dec 2026, 21:30DrawAnna, Marco";

/** The records without the tab they belong to, which a loaded game must not keep. */
async function savedGames(page: Page) {
  const { records } = await readDatabaseWithMarks(page);
  return records.map((record) => ({ ...record, savedBy: "" }));
}

function withoutTabs(records: object[]) {
  return records.map((record) => ({ ...record, savedBy: "" }));
}

test("a copy brings the same games to an empty browser", async ({
  page,
  browser,
}) => {
  // In Rome it is already the next day, in London it is not.
  await page.clock.setSystemTime(new Date("2026-12-31T00:05:00+01:00"));
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 3);
  await endWith(page, "Marco won");
  await expectResult(page, "Marco wins the game", [
    [1, "Marco"],
    [2, "Anna"],
  ]);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await putRecords(page, [
    ...THREE_GAMES,
    savedGame("five", {
      names: SIX.slice(0, 5),
      commandersOf: (name) => [`${name} & co <b>`, `Second "é" of ${name}`],
      daysAgo: 3,
      events: [out(1), concession(5), lifeChange(2, 4)],
    }),
  ]);
  await lookAtPage(page);
  await openPastGames(page);
  const lines = await page.getByRole("listitem").allTextContents();
  expect(lines).toHaveLength(5);

  const file = await saveCopy(page);
  expect(file.name).toBe("komanda-2026-12-31.json");
  await expect(copyStatus(page)).toHaveText(
    "The copy with 5 games is ready. Look for komanda-2026-12-31.json in your downloads.",
  );
  await expect(problem(page)).toHaveCount(0);

  const context = await browser.newContext();
  const phone = await context.newPage();
  await openListWith(phone, []);
  await expect(phone.getByText(/^No games yet/)).toBeVisible();
  await expect(button(phone, "Save a copy")).toHaveCount(0);
  await chooseFile(phone, file);
  await expect(copyStatus(phone)).toHaveText("5 games were added.");
  await expectList(phone, lines);
  await expect(button(phone, "Save a copy")).toBeVisible();

  const before = await readDatabaseWithMarks(page);
  const after = await readDatabaseWithMarks(phone);
  expect(withoutTabs(after.records)).toEqual(withoutTabs(before.records));
  expect(after.openGameId).toBeUndefined();
  // A name of a tab in the file must not count here.
  const tabs = new Set(before.records.map(({ savedBy }) => savedBy));
  for (const { savedBy } of after.records) expect(tabs).not.toContain(savedBy);

  await openDetails(phone, "Giulia", "Not finished");
  await expect(standings(phone)).toHaveText([
    'Life 40AnnaAnna & co <b>Second "é" of AnnaOut',
    'Life 44MarcoMarco & co <b>Second "é" of Marco',
    'Life 40SaraSara & co <b>Second "é" of Sara',
    'Life 40LucaLuca & co <b>Second "é" of Luca',
    'Life 40GiuliaGiulia & co <b>Second "é" of GiuliaConceded',
  ]);
  await expect(history(phone)).toHaveText([
    "Marco gains 4, now at 44",
    "Giulia concedes",
    "Anna is eliminated",
  ]);
  await context.close();
});

test("loading twice adds nothing, and never changes a game that is there", async ({
  page,
}) => {
  const longer = savedGame("open", {
    daysAgo: 1,
    events: [lifeChange(2, -5), lifeChange(1, -1), lifeChange(1, -1)],
  });
  await openListWith(page, [longer]);
  const [before] = (await readDatabaseWithMarks(page)).records;
  await chooseFile(page, copyFile(THREE_GAMES));
  await expect(copyStatus(page)).toHaveText(
    "2 games were added. 1 game was already here and did not change.",
  );
  await expectList(page, [NEW, OPEN, OLD]);
  const first = await readDatabaseWithMarks(page);
  expect(first.records).toContainEqual(before);
  expect(first.records).toHaveLength(3);

  // Twice in a row, through the same field.
  for (let i = 0; i < 2; i++) {
    await chooseFile(page, copyFile(THREE_GAMES));
    await expect(copyStatus(page)).toHaveText(
      "No games were added. 3 games were already here and did not change.",
    );
    expect(await readDatabaseWithMarks(page)).toEqual(first);
  }
  await expectList(page, [NEW, OPEN, OLD]);
});

test("a shorter version on the device is not replaced by a longer one", async ({
  page,
}) => {
  await openListWith(page, [savedGame("open", { daysAgo: 1 })]);
  const before = await readDatabaseWithMarks(page);
  await chooseFile(page, copyFile([THREE_GAMES[2]]));
  await expect(copyStatus(page)).toHaveText(
    /^No games were added\. 1 game was/,
  );
  expect(await readDatabaseWithMarks(page)).toEqual(before);
});

test("a deleted game comes back, and can be continued in every tab", async ({
  page,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 2);
  const list = await openWithoutGame(page.context());
  await openPastGames(list);
  const file = await saveCopy(list);
  await openDetails(list, "Not finished", "Not finished");
  await deleteGame(list);
  await expect(list.getByText(/^No games yet/)).toBeVisible();
  await lookAtPage(list);

  await chooseFile(list, file);
  await expect(copyStatus(list)).toHaveText(LOADED_ONE);
  // The mark for everyone is gone.
  const { marks, openGameId } = await readDatabaseWithMarks(list);
  expect(marks.filter(([, tab]) => tab === "deleted")).toEqual([]);
  expect(openGameId).toBeUndefined();

  // In the tab that deleted it.
  await openDetails(list, "Not finished", "Not finished");
  await button(list, "Continue this game").tap();
  await expectLife(list, "Anna", 38);
  await lookAtPage(list);
  await tapTimes(list, "Marco loses 1", 1);
  await expect(problem(list)).toHaveCount(0);
  await list.reload();
  await expectHistory(list, [
    "Marco loses 1, now at 39",
    "Anna loses 2, now at 38",
  ]);
  await button(list, "Undo").tap();
  await button(list, "Undo").tap();
  await expectLife(list, "Anna", 40);

  // In the tab that had it before, after a reload.
  await page.reload();
  await expectLife(page, "Anna", 40);
  await lookAtPage(page);
  await tapTimes(page, "Anna gains 1", 1);
  await page.reload();
  await expectLife(page, "Anna", 41);
  await expect(problem(page)).toHaveCount(0);
  // The other one has lost it to a tab, not to a deletion.
  await tapTimes(list, "Marco loses 1", 1);
  await expect(problem(list)).toHaveText(OPENED_ELSEWHERE);
});

for (const kind of ["had it", "could not take it"] as const) {
  test(`the tab that ${kind} before a deletion cannot overwrite the loaded game`, async ({
    page,
    context,
  }) => {
    // The game was itself loaded from a file, and is loaded from it again below.
    await openListWith(page, []);
    const file = copyFile([THREE_GAMES[2]]);
    await chooseFile(page, file);
    await expect(copyStatus(page)).toHaveText(LOADED_ONE);
    const older = await openWithoutGame(context);
    await openPastGames(older);
    await openDetails(older, "Not finished", "Not finished");
    if (kind === "could not take it") await makeSavingFail(older, true);
    await button(older, "Continue this game").tap();
    await expectLife(older, "Marco", 35);
    await lookAtPage(older);
    if (kind === "could not take it") await makeSavingFail(older, false);
    // What this tab has now. It could match the file, but the tab must still not count.
    const own = await saveCopy(page);

    await openDetails(page, "Not finished", "Not finished");
    await deleteGame(page);
    await expect(page.getByText(/^No games yet/)).toBeVisible();
    await lookAtPage(page);
    await chooseFile(page, kind === "had it" ? own : file);
    await expect(copyStatus(page)).toHaveText(LOADED_ONE);
    const loaded = await readDatabaseWithMarks(page);
    expect(loaded.records).toHaveLength(1);

    await tapTimes(older, "Marco loses 1", 1);
    await expect(problem(older)).toHaveText(OPENED_ELSEWHERE);
    expect(await readDatabaseWithMarks(page)).toEqual(loaded);
    // Leaving would delete the game, if the tab still had it.
    await leaveGame(older);
    await expect(problem(older)).toHaveText(/opened in another tab/);
    await lookAtPage(older);
    expect((await readDatabaseWithMarks(page)).records).toEqual(loaded.records);

    // After opening it again, the same tab can save it.
    await openPastGames(older);
    await openDetails(older, "Not finished", "Not finished");
    await button(older, "Continue this game").tap();
    await expectLife(older, "Marco", 35);
    await lookAtPage(older);
    await tapTimes(older, "Marco loses 1", 1);
    await older.reload();
    await expectLife(older, "Marco", 34);
  });
}

test("a copy has the damaged and newer records too, and changes nothing", async ({
  page,
}) => {
  // Another tab has a game open, and must keep it.
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 1);
  const strange = [
    { id: "damaged", version: 1, savedBy: "x", game: { players: "Anna" } },
    { id: "newer", version: 7, match: [{ deep: [null, 1.5, "é"] }] },
    { id: "nothing" },
  ];
  await putRecords(page, [...THREE_GAMES, ...strange]);
  const list = await openWithoutGame(page.context());
  await openPastGames(list);
  await expect(list.getByRole("listitem")).toHaveCount(7);
  const before = await readDatabaseWithMarks(list);

  const { text } = await saveCopy(list);
  const content = JSON.parse(text) as { games: object[] };
  expect(content).toEqual({
    app: "komanda",
    version: 1,
    games: before.records,
  });
  expect(content.games).toEqual(expect.arrayContaining(strange));
  expect(await readDatabaseWithMarks(list)).toEqual(before);
  await tapTimes(page, "Anna loses 1", 1);
  await expectLife(page, "Anna", 38);
  await page.reload();
  await expectLife(page, "Anna", 38);
  await expect(problem(page)).toHaveCount(0);

  // The good ones can be loaded, the others are counted.
  const context = await page.context().browser()!.newContext();
  const phone = await context.newPage();
  await openListWith(phone, []);
  await chooseFile(phone, { name: "copy.txt", text });
  await expect(copyStatus(phone)).toHaveText(
    "4 games were added. 3 games could not be read and were not added.",
  );
  await context.close();
});

test("a copy waits for a change that is still being saved", async ({
  page,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 1);
  const release = await keepDatabaseBusy(await openHelper(page));
  await endWith(page, "Draw");
  await expect(title(page)).toHaveText("The game ends in a draw");
  await lookAtPage(page);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);
  await button(page, "Past games").tap();
  await release();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await lookAtPage(page);
  const { text } = await saveCopy(page);
  expect(text).toContain('"game-end"');
  await expect(problem(page)).toHaveCount(0);
});

test("a copy says so when the last change could not be saved", async ({
  page,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 1);
  await expect
    .poll(
      async () =>
        (await readDatabaseWithMarks(page)).records[0]?.game.events.length,
    )
    .toBe(1);
  await makeSavingFail(page, true);
  await endWith(page, "Draw");
  await expect(title(page)).toHaveText("The game ends in a draw");
  await lookAtPage(page);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);
  await openPastGames(page);
  const { text } = await saveCopy(page);
  expect(text).not.toContain('"game-end"');
  await expect(problem(page)).toHaveText(
    /The last change of a game is not saved yet, so it is not in the copy\./,
  );
  // The longest message of all.
  for (const height of [640, 360]) {
    await page.setViewportSize({ width: 360, height });
    await expectAllFits(page);
    await expect(problem(page)).toBeInViewport({ ratio: 1 });
  }
});

test("a copy that cannot be made says so, and downloads nothing", async ({
  page,
}) => {
  await page.clock.install();
  await openListWith(page, THREE_GAMES);
  const release = await keepDatabaseBusy(await openHelper(page));
  let downloads = 0;
  page.on("download", () => downloads++);
  await button(page, "Save a copy").tap();
  await expect(copyStatus(page)).toHaveText("Saving a copy…");
  await page.clock.runFor(5000);
  await expect(problem(page)).toHaveText(/^The copy could not be made\./);
  expect(downloads).toBe(0);
  await release();
  await saveCopy(page);
  await expect(problem(page)).toHaveCount(0);
});

test("a file that is refused changes nothing, and the app works on", async ({
  page,
}, testInfo) => {
  await openListWith(page, THREE_GAMES.slice(0, 2));
  const before = await readDatabaseWithMarks(page);
  const good = copyFile(THREE_GAMES);
  const large = testInfo.outputPath("large.json");
  await writeFile(large, good.text.padEnd(50_000_001));

  const files: [TestFile | string, RegExp][] = [
    [{ name: "komanda.json", text: "" }, /^This file is empty\./],
    [{ name: "photo.jpg", text: "\u0000\u0001JFIF" }, /not from komanda/],
    [{ name: "other.json", text: '{"games":[]}' }, /not from komanda/],
    [{ ...good, text: good.text.slice(0, -20) }, /^This file is damaged\./],
    [copyFile(THREE_GAMES, { version: 2 }), /^A newer version of the app/],
    [large, /larger than 50 MB/],
  ];
  for (const [file, words] of files) {
    await chooseFile(page, file);
    await expect(problem(page)).toHaveText(words);
    await expect(problem(page)).toHaveText(/Nothing was added\./);
    await expect(copyStatus(page)).toHaveText("");
    expect(await readDatabaseWithMarks(page)).toEqual(before);
  }
  await expectList(page, [NEW, OLD]);

  await chooseFile(page, good);
  await expect(copyStatus(page)).toHaveText(/^1 game was added\./);
  await expect(problem(page)).toHaveCount(0);
  await expectList(page, [NEW, OPEN, OLD]);
});

test("nothing in a file runs or breaks the page", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const code = '<img src=x onerror="document.title=1">';
  const longId = "x".repeat(100_000);
  await openListWith(page, []);
  await chooseFile(
    page,
    copyFile([
      savedGame("__proto__", { names: [code, "Marco"] }),
      savedGame("deleted", { daysAgo: 1, names: ["\u202eAnna", "\ud800"] }),
      savedGame(longId, { daysAgo: 2, life: Number.MAX_SAFE_INTEGER }),
      savedGame("bad", { events: [{ type: "energy-change", playerId: "p1" }] }),
      { ...THREE_GAMES[0], putAside: [[]] },
      7,
    ]),
  );
  await expect(copyStatus(page)).toHaveText(
    "3 games were added. 3 games could not be read and were not added.",
  );
  await expect(page.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("listitem").first()).toContainText(code);
  await expect(page.locator("img")).toHaveCount(0);
  await openDetails(page, code, "Not finished");
  await button(page, "Continue this game").tap();
  await expectStarted(page, [code, "Marco"]);
  await lookAtPage(page);
  await page.reload();
  await expectStarted(page, [code, "Marco"]);
  await expect(page).toHaveTitle("komanda");
  expect(errors).toEqual([]);
});

for (const kind of ["at once", "a moment later"] as const) {
  test(`when adding fails half way ${kind}, nothing is added`, async ({
    page,
  }) => {
    await openListWith(page, [THREE_GAMES[0]]);
    await openDetails(page, "Marco won", "Marco won");
    await deleteGame(page);
    await expect(page.getByText(/^No games yet/)).toBeVisible();
    await lookAtPage(page);
    const before = await readDatabaseWithMarks(page);
    await page.evaluate((isAtOnce) => {
      const stores = IDBObjectStore.prototype;
      const { add } = stores;
      let count = 0;
      stores.add = function (value: unknown, key?: IDBValidKey) {
        if (this.name !== "games" || ++count < 30) {
          return key === undefined
            ? add.call(this, value)
            : add.call(this, value, key);
        }
        if (isAtOnce) throw new DOMException("Full", "QuotaExceededError");
        // The same game again, which the database refuses.
        add.call(this, value);
        return add.call(this, value);
      };
      Object.assign(window, { repair: () => (stores.add = add) });
    }, kind === "at once");
    // Enough for a second part.
    const more = Array.from({ length: 40 }, (_, index) =>
      savedGame(`more-${index}`, { daysAgo: index + 5 }),
    );
    const file = copyFile([...THREE_GAMES, ...more]);
    await chooseFile(page, file);
    await expect(problem(page)).toHaveText(
      /^The device could not save the games, so nothing was added\./,
    );
    expect(await readDatabaseWithMarks(page)).toEqual(before);

    await page.evaluate(() =>
      (window as unknown as { repair: () => void }).repair(),
    );
    await chooseFile(page, file);
    await expect(copyStatus(page)).toHaveText("43 games were added.");
    await expect(page.getByRole("listitem")).toHaveCount(43);
  });
}

const UNKNOWN =
  "The device did not answer in time, so it is not known whether the games were added. You can safely load the file again: no game is added twice.";

test("a device without an answer: the app does not claim to know the result", async ({
  page,
}) => {
  await page.clock.install();
  await openListWith(page, THREE_GAMES.slice(0, 1));
  const helper = await openHelper(page);
  const release = await keepDatabaseBusy(helper);
  await chooseFile(page, copyFile(THREE_GAMES));
  await expect(copyStatus(page)).toHaveText("Loading the copy…");
  // A second tap, while it is busy, opens no list of files.
  await expect(button(page, "Load a copy")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  let choosers = 0;
  page.on("filechooser", () => choosers++);
  await button(page, "Load a copy").tap({ force: true });
  await button(page, "Save a copy").tap({ force: true });
  await page.clock.runFor(5000);
  await expect(problem(page).filter({ hasText: UNKNOWN })).toBeVisible();
  expect(choosers).toBe(0);
  // The list that was there stays.
  await expectList(page, [NEW]);

  await release();
  expect(await savedGames(helper)).toHaveLength(1);
  await chooseFile(page, copyFile(THREE_GAMES));
  await expect(copyStatus(page)).toHaveText(/^2 games were added\./);
});

test("a late answer: the games are there, and loading again adds none twice", async ({
  page,
}) => {
  await page.clock.install();
  await openListWith(page, []);
  const helper = await openHelper(page);
  await holdBackAnswers(page);
  await chooseFile(page, copyFile(THREE_GAMES));
  await expect.poll(() => savedGames(helper)).toHaveLength(3);
  await page.clock.runFor(5000);
  await expect(problem(page).filter({ hasText: UNKNOWN })).toBeVisible();

  await page.reload();
  await openPastGames(page);
  await chooseFile(page, copyFile(THREE_GAMES));
  await expect(copyStatus(page)).toHaveText(/^No games were added\. 3 games/);
  await expectList(page, [NEW, OPEN, OLD]);
});

test("two tabs that load the same file at once add each game once", async ({
  page,
}) => {
  await openListWith(page, []);
  const other = await openWithoutGame(page.context());
  await openPastGames(other);
  const helper = await openHelper(page);
  const release = await keepDatabaseBusy(helper);
  for (const tab of [page, other]) {
    await chooseFile(tab, copyFile(THREE_GAMES));
    await expect(copyStatus(tab)).toHaveText("Loading the copy…");
  }
  await release();
  await expect(copyStatus(page)).toHaveText("3 games were added.");
  await expect(copyStatus(other)).toHaveText(/^No games were added\. 3 games/);
  await expectList(other, [NEW, OPEN, OLD]);
});

test("loading does not change which game is open, here or in another tab", async ({
  page,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 1);
  const list = await openWithoutGame(page.context());
  await openPastGames(list);
  const { openGameId } = await readDatabaseWithMarks(list);
  expect(openGameId).toBeDefined();
  await chooseFile(list, copyFile(THREE_GAMES));
  await expect(copyStatus(list)).toHaveText("3 games were added.");
  expect((await readDatabaseWithMarks(list)).openGameId).toBe(openGameId);
  await tapTimes(page, "Anna loses 1", 1);
  await page.reload();
  await expectLife(page, "Anna", 38);
});

test("the result is still there for people who left the page meanwhile", async ({
  page,
}) => {
  await openListWith(page, THREE_GAMES.slice(0, 1));
  const release = await keepDatabaseBusy(await openHelper(page));
  await chooseFile(page, copyFile(THREE_GAMES));
  await expect(copyStatus(page)).toHaveText("Loading the copy…");
  await button(page, "Back").tap();
  await expect(button(page, "Start game")).toBeVisible();
  await release();
  await lookAtPage(page);
  await openPastGames(page);
  await expect(copyStatus(page)).toHaveText(/^2 games were added\./);
  await expectList(page, [NEW, OPEN, OLD]);

  // It is about the last file, so it goes away when people go on.
  await openDetails(page, "Not finished", "Not finished");
  await button(page, "Back").tap();
  await expectListPage(page);
  await expect(copyStatus(page)).toHaveText("");
});

test("choosing no file changes nothing and shows no message", async ({
  page,
}) => {
  await openListWith(page, THREE_GAMES);
  const before = await readDatabaseWithMarks(page);
  const opening = page.waitForEvent("filechooser");
  await button(page, "Load a copy").tap();
  const chooser = await opening;
  // No type is named, so every phone offers the file.
  expect(await chooser.element().getAttribute("accept")).toBeNull();
  await chooser.setFiles([]);
  await lookAtPage(page);
  await expect(copyStatus(page)).toHaveText("");
  await expect(problem(page)).toHaveCount(0);
  expect(await readDatabaseWithMarks(page)).toEqual(before);
});

test("the keyboard only: save a copy and load it", async ({ page }) => {
  await page.goto("/");
  await putRecords(page, THREE_GAMES);
  const { keyboard } = page;
  await button(page, "Past games").press("Enter");
  await expect(title(page)).toBeFocused();
  await expect(button(page, "Save a copy")).toBeVisible();
  await keyboard.press("Tab");
  await expect(button(page, "Save a copy")).toBeFocused();
  const downloading = page.waitForEvent("download");
  await keyboard.press("Enter");
  const path = await (await downloading).path();
  const text = await readFile(path, "utf8");
  await expect(copyStatus(page)).toHaveText(/^The copy with 3 games is ready/);
  await expect(button(page, "Save a copy")).toBeFocused();

  await keyboard.press("Tab");
  // Before the check of the focus, not after it. Playwright asks the page to report the
  // list of files, and on a slow computer a key can overtake that. The check waits for an
  // answer from the page, so by then the page has also heard the question before it.
  const opening = page.waitForEvent("filechooser");
  await expect(button(page, "Load a copy")).toBeFocused();
  await keyboard.press("Space");
  await (
    await opening
  ).setFiles({
    name: "copy.json",
    mimeType: "application/json",
    buffer: Buffer.from(text),
  });
  await expect(copyStatus(page)).toHaveText(/3 games were already here/);
  await expect(button(page, "Load a copy")).toBeFocused();
});

test("the longest messages fit, also on a low screen", async ({ page }) => {
  await page.clock.install({ time: EVENING });
  const many = Array.from({ length: 12 }, (_, index) =>
    savedGame(`many-${index}`, { daysAgo: index }),
  );
  await openListWith(page, many);
  await expect(page.getByRole("listitem")).toHaveCount(12);
  const sizes = [
    { width: 360, height: 640 },
    { width: 640, height: 360 },
  ];
  async function expectFitsAndInSight() {
    for (const size of sizes) {
      await page.setViewportSize(size);
      await expectAllFits(page);
      const message = page.getByRole("status").or(page.getByRole("alert"));
      const shown = message.filter({ hasText: /./ });
      await expect(shown).toHaveCount(1);
      await expect(shown).toBeInViewport({ ratio: 1 });
      await expect(button(page, "Back")).toBeInViewport({ ratio: 1 });
    }
  }

  const bad = Array.from({ length: 1000 }, () => ({}));
  const more = Array.from({ length: 100 }, (_, index) =>
    savedGame(`more-${index}`, { daysAgo: index + 20 }),
  );
  await chooseFile(page, copyFile([...many, ...more, ...bad]));
  await expect(copyStatus(page)).toHaveText(
    "100 games were added. 12 games were already here and did not change. 1000 games could not be read and were not added.",
  );
  await expect(page.getByRole("listitem")).toHaveCount(112);
  await expectFitsAndInSight();

  await chooseFile(page, copyFile([], { version: 2 }));
  await expect(problem(page)).toHaveText(/^A newer version/);
  await expectFitsAndInSight();

  await saveCopy(page);
  await expect(copyStatus(page)).toHaveText(/^The copy with 112 games/);
  await expectFitsAndInSight();
});
