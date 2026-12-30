import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  dialog,
  endWith,
  expectHistory,
  expectLife,
  expectResult,
  SIX,
  startGame,
  tapTimes,
} from "./gamePage";
import {
  askToDelete,
  concession,
  deleteGame,
  draw,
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
  holdBackRefusals,
  keepDatabaseBusy,
  makeSavingFail,
  makeSavingFailFromStart,
  putRecords,
  readDatabase,
} from "./savedGames";
import {
  button,
  expectGoesFirst,
  expectNames,
  expectStarted,
  fillPlayers,
  leaveGame,
  lifeField,
  lookAtPage,
} from "./setupPage";

// The dates on the pages do not depend on where the tests run.
test.use({ timezoneId: "Europe/Rome" });

const TWO = ["Anna", "Marco"];
const DRAW = "The game ends in a draw";
const OPENED_ELSEWHERE =
  "This game was opened in another tab. Changes made here are not saved.";
const DELETED_ELSEWHERE =
  "This game was deleted in another tab. Changes made here are not saved.";

/** Three games, and their lines in the list. */
const THREE_GAMES = [
  savedGame("old", { daysAgo: 2, events: [draw] }),
  savedGame("new", { events: [lifeChange(1, -3), win(2)] }),
  savedGame("open", { daysAgo: 1, events: [lifeChange(2, -5)] }),
];
const NEW = "30 Dec 2026, 21:30Marco wonAnna, Marco";
const OPEN = "29 Dec 2026, 21:30Not finishedAnna, Marco";
const OLD = "28 Dec 2026, 21:30DrawAnna, Marco";

function notice(page: Page) {
  return page.getByRole("alert").getByRole("paragraph");
}

async function savedIds(page: Page) {
  const { records } = await readDatabase(page);
  return records.map(({ id }) => id).toSorted();
}

/** A page of the same site without the app, which can look at the database. */
async function openHelper(page: Page) {
  const helper = await page.context().newPage();
  await helper.route("**/blank", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Blank</p>" }),
  );
  await helper.goto("/blank");
  return helper;
}

test("two games that were played are in the list, with their details", async ({
  page,
}) => {
  await page.clock.setSystemTime(new Date("2026-12-30T21:30:00+01:00"));
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 3);
  await endWith(page, "Marco won");
  await expectResult(page, "Marco wins the game", [
    [1, "Marco"],
    [2, "Anna"],
  ]);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);

  await page.clock.setSystemTime(new Date("2026-12-31T00:05:00+01:00"));
  await lifeField(page).fill("25");
  await button(page, "Player 2 goes first").tap();
  await button(page, "Start game").tap();
  await expectStarted(page, TWO, { life: 25, first: "Marco" });
  await lookAtPage(page);
  await endWith(page, "Draw");
  await expectResult(page, DRAW, [
    [1, "Anna"],
    [1, "Marco"],
  ]);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);

  await openPastGames(page);
  await expectList(page, ["31 Dec 2026, 00:05DrawAnna, Marco", NEW]);
  await openDetails(page, "Marco won", "Marco won");
  await expect(page.getByText("30 Dec 2026, 21:30")).toBeVisible();
  await expect(
    page.getByText("Starting life 40. Anna went first."),
  ).toBeVisible();
  await expect(standings(page)).toHaveText([
    "Place 1MarcoCommander of Marco",
    "Place 2AnnaCommander of Anna",
  ]);
  await expect(history(page)).toHaveText([
    "Marco wins the game",
    "Anna loses 3, now at 37",
  ]);

  await button(page, "Back").tap();
  await expectListPage(page);
  await openDetails(page, "00:05", "Draw");
  await expect(
    page.getByText("Starting life 25. Marco went first."),
  ).toBeVisible();
  await expect(history(page)).toHaveText([DRAW]);
});

test("without saved games the page says so", async ({ page }) => {
  await openListWith(page, []);
  await expect(page.getByText(/^No games yet\./)).toBeVisible();
  await expectList(page, []);
  await expect(notice(page)).toHaveCount(0);
});

test("games that cannot be loaded are not an empty list, and can be tried again", async ({
  page,
}) => {
  await page.goto("/");
  await putRecords(page, THREE_GAMES);
  await page.evaluate(() => {
    const stores = IDBObjectStore.prototype;
    const { getAll } = stores;
    stores.getAll = () => {
      throw new DOMException("Broken", "UnknownError");
    };
    Object.assign(window, { repair: () => (stores.getAll = getAll) });
  });
  await openPastGames(page);
  const failed = "Saved games cannot be loaded right now. Nothing was deleted.";
  await expect(notice(page)).toHaveText(failed);
  await expect(page.getByText(/^No games yet/)).toHaveCount(0);
  await button(page, "Try again").tap();
  await expect(notice(page)).toHaveText(failed);
  await expect(title(page)).toBeFocused();

  await page.evaluate(() =>
    (window as unknown as { repair: () => void }).repair(),
  );
  await button(page, "Try again").tap();
  await expectList(page, [NEW, OPEN, OLD]);
  await expect(notice(page)).toHaveCount(0);
});

test("a storage without an answer ends with the message, and never looks empty", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await putRecords(page, THREE_GAMES);
  const release = await keepDatabaseBusy(await openHelper(page));
  await openPastGames(page);
  await expect(page.getByText("Loading…")).toBeVisible();
  await expect(page.getByText(/^No games yet/)).toHaveCount(0);
  await page.clock.runFor(5000);
  await expect(notice(page)).toHaveText(/^Saved games cannot be loaded/);
  await release();
  await button(page, "Try again").tap();
  await expectList(page, [NEW, OPEN, OLD]);
});

test("the details show who was out or conceded, and shared places", async ({
  page,
}) => {
  const names = ["Anna", "Marco", "Sara", "Luca", "Giulia"];
  await openListWith(page, [
    savedGame("win", {
      names,
      events: [concession(2), out(4), win(3)],
    }),
    savedGame("draw", {
      names,
      daysAgo: 1,
      events: [out(1), concession(5), draw],
    }),
  ]);
  await openDetails(page, "Sara won", "Sara won");
  await expect(standings(page)).toHaveText([
    "Place 1SaraCommander of Sara",
    "Place 2AnnaCommander of Anna",
    "Place 2GiuliaCommander of Giulia",
    "Place 4LucaCommander of LucaOut",
    "Place 5MarcoCommander of MarcoConceded",
  ]);
  await expect(history(page)).toHaveText([
    "Sara wins the game",
    "Luca is eliminated",
    "Marco concedes",
  ]);
  // Nothing here changes a finished game.
  await expect(page.getByRole("button")).toHaveText(["Back", "Delete game"]);

  await button(page, "Back").tap();
  await expectListPage(page);
  await openDetails(page, "Draw", "Draw");
  await expect(standings(page)).toHaveText([
    "Place 1MarcoCommander of Marco",
    "Place 1SaraCommander of Sara",
    "Place 1LucaCommander of Luca",
    "Place 4GiuliaCommander of GiuliaConceded",
    "Place 5AnnaCommander of AnnaOut",
  ]);
  await expect(history(page)).toHaveText([
    DRAW,
    "Giulia concedes",
    "Anna is eliminated",
  ]);
});

test("a game that is not finished shows its life, and goes on with undo", async ({
  page,
}) => {
  await openListWith(page, [
    ...THREE_GAMES,
    savedGame("three", {
      names: ["Anna", "Marco", "Sara"],
      daysAgo: 3,
      events: [lifeChange(1, -47), out(1), lifeChange(2, 65)],
    }),
  ]);
  await openDetails(page, "Sara", "Not finished");
  await expect(standings(page)).toHaveText([
    "Life -7AnnaCommander of AnnaOut",
    "Life 105MarcoCommander of Marco",
    "Life 40SaraCommander of Sara",
  ]);
  await button(page, "Back").tap();
  await expectListPage(page);

  await openDetails(page, "29 Dec", "Not finished");
  await expect(history(page)).toHaveText(["Marco loses 5, now at 35"]);
  await button(page, "Continue this game").tap();
  await expectLife(page, "Marco", 35);
  await expect(title(page)).toBeFocused();
  // It is the open game from now on, also before anything changes in it.
  await page.reload();
  await expectLife(page, "Marco", 35);
  await lookAtPage(page);
  await tapTimes(page, "Anna loses 1", 2);
  await expectHistory(page, [
    "Anna loses 2, now at 38",
    "Marco loses 5, now at 35",
  ]);

  await page.reload();
  await expectLife(page, "Anna", 38);
  await button(page, "Undo").tap();
  await button(page, "Undo").tap();
  await expectLife(page, "Marco", 40);
  await page.reload();
  await expectHistory(page, []);
  await expect(notice(page)).toHaveCount(0);
  const { records, openGameId } = await readDatabase(page);
  expect(openGameId).toBe("open");
  expect(records).toHaveLength(4);
  expect(records).toEqual(expect.arrayContaining(THREE_GAMES.slice(0, 2)));
});

test("a game that cannot be continued stays in the list, with a message", async ({
  page,
}) => {
  await page.clock.install();
  await openListWith(page, THREE_GAMES);
  await openDetails(page, "Not finished", "Not finished");
  const release = await keepDatabaseBusy(await openHelper(page));
  await button(page, "Continue this game").tap();
  await expect(page.getByText("Loading…")).toBeVisible();
  await page.clock.runFor(5000);
  await expect(notice(page)).toHaveText(
    "The game of 29 Dec 2026, 21:30 could not be opened right now. Try again.",
  );
  await release();
  expect((await readDatabase(page)).openGameId).toBeUndefined();
  await lookAtPage(page);

  // Meanwhile another tab deletes it.
  const other = await page.context().newPage();
  await openListWith(other, []);
  await openDetails(other, "Not finished", "Not finished");
  await deleteGame(other);
  await expectList(other, [NEW, OLD]);
  await button(page, "Continue this game").tap();
  await expectList(page, [NEW, OLD]);
  await expect(notice(page)).toHaveText(/was changed or deleted/);
});

test("a game that is continued on a full phone is saved later", async ({
  page,
}) => {
  await openListWith(page, THREE_GAMES);
  await openDetails(page, "Not finished", "Not finished");
  await makeSavingFail(page, true);
  await button(page, "Continue this game").tap();
  await expectLife(page, "Marco", 35);
  await expect(notice(page)).toHaveText(/^Saving did not work/);
  await lookAtPage(page);
  await makeSavingFail(page, false);
  await tapTimes(page, "Marco loses 1", 1);
  await expect(notice(page)).toHaveCount(0);
  await page.reload();
  await expectLife(page, "Marco", 34);
});

test("a late answer to 'Continue this game' does not open it", async ({
  page,
}) => {
  await openListWith(page, THREE_GAMES);
  await openDetails(page, "Not finished", "Not finished");
  const helper = await openHelper(page);
  const release = await keepDatabaseBusy(helper);
  await button(page, "Continue this game").tap();
  await expect(page.getByText("Loading…")).toBeVisible();
  await page.goBack();
  await expectListPage(page);
  await page.goBack();
  await expect(button(page, "Start game")).toBeVisible();
  await release();
  // The answer has come when the database shows it.
  await expect
    .poll(async () => (await readDatabase(helper)).openGameId)
    .toBe("open");
  await lookAtPage(page);
  await expect(button(page, "Start game")).toBeVisible();
});

test("deleting asks first, and deletes only that game", async ({ page }) => {
  await openListWith(page, THREE_GAMES);
  await openDetails(page, "Marco won", "Marco won");
  await askToDelete(page);
  await expect(dialog(page)).toHaveAccessibleDescription(
    /30 Dec 2026, 21:30: Anna, Marco.*Your other games stay saved\./,
  );
  await expect(button(page, "No, keep")).toBeFocused();
  await button(page, "No, keep").tap();
  await expect(dialog(page)).toHaveCount(0);
  await lookAtPage(page);
  expect(await savedIds(page)).toEqual(["new", "old", "open"]);

  await deleteGame(page);
  await expectList(page, [OPEN, OLD]);
  await expect(title(page)).toBeFocused();
  expect((await readDatabase(page)).records).toEqual([
    THREE_GAMES[0],
    THREE_GAMES[2],
  ]);
  await page.reload();
  await openPastGames(page);
  await expectList(page, [OPEN, OLD]);
});

test("a deletion that fails says so, and the game stays", async ({ page }) => {
  await page.clock.install();
  await openListWith(page, THREE_GAMES);
  await openDetails(page, "Draw", "Draw");
  const failed =
    "The game of 28 Dec 2026, 21:30 could not be deleted. It is still in the list.";
  await makeSavingFail(page, true);
  await deleteGame(page);
  await expect(notice(page)).toHaveText(failed);
  // Also in sight after scrolling, as the button is.
  await page.setViewportSize({ width: 360, height: 300 });
  for (const end of [0, 10_000]) {
    await page.evaluate((y) => window.scrollTo(0, y), end);
    await expect(notice(page)).toBeInViewport({ ratio: 1 });
  }
  await makeSavingFail(page, false);

  // Without an answer it says the same, and does not delete the game later either.
  const helper = await openHelper(page);
  const release = await keepDatabaseBusy(helper);
  await lookAtPage(page);
  await deleteGame(page);
  await expect(button(page, "Deleting…")).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  await page.clock.runFor(5000);
  await expect(notice(page)).toHaveText(failed);
  await button(page, "Back").tap();
  await expectListPage(page);
  await expectList(page, [NEW, OPEN, OLD]);
  await release();
  expect((await readDatabase(helper)).records).toHaveLength(3);

  await openDetails(page, "Draw", "Draw");
  await expect(notice(page)).toHaveCount(0);
  await deleteGame(page);
  await expectList(page, [NEW, OPEN]);
});

for (const kind of ["that has it", "that could not take it"] as const) {
  test(`a deleted game does not come back from the tab ${kind}`, async ({
    page,
    context,
  }) => {
    await startGame(page, TWO);
    await tapTimes(page, "Anna loses 1", 1);
    const other = await context.newPage();
    // On a full phone the tab opens the game without being able to write that.
    if (kind === "that could not take it") await makeSavingFailFromStart(other);
    await other.goto("/");
    await expectLife(other, "Anna", 39);
    if (kind === "that could not take it") await makeSavingFail(other, false);

    const helper = await openHelper(page);
    // A third tab, which opens the list without taking the open game.
    const list = await context.newPage();
    await list.addInitScript(() => {
      const stores = IDBObjectStore.prototype;
      const { get } = stores;
      stores.get = function (key) {
        if (key !== "open-game") return get.call(this, key);
        stores.get = get;
        return get.call(this, "nothing");
      };
    });
    await list.goto("/");
    await openPastGames(list);
    await openDetails(list, "Not finished", "Not finished");
    await deleteGame(list);
    await expect(list.getByText(/^No games yet/)).toBeVisible();
    expect((await readDatabase(helper)).openGameId).toBeUndefined();

    for (const tab of [other, page]) {
      await tapTimes(tab, "Marco loses 1", 1);
      await expectLife(tab, "Marco", 39);
      await expect(notice(tab)).toHaveText(DELETED_ELSEWHERE);
      expect(await savedIds(helper)).toEqual([]);
    }
    await lookAtPage(other);
    await leaveGame(other);
    await expect(notice(other)).toHaveCount(0);
    expect(await savedIds(helper)).toEqual([]);
    await button(page, "Reload").tap();
    await expectNames(page, ["", "", "", ""]);
  });
}

test("the list takes no game from another tab, and 'Continue' does", async ({
  page,
}) => {
  await openListWith(page, THREE_GAMES);
  await openDetails(page, "Not finished", "Not finished");
  await button(page, "Continue this game").tap();
  await expectLife(page, "Marco", 35);
  await lookAtPage(page);

  const list = await page.context().newPage();
  await list.goto("/");
  await expectLife(list, "Marco", 35);
  await lookAtPage(list);
  await page.reload();
  await expectLife(page, "Marco", 35);
  await lookAtPage(page);
  // Leaving fails here, because the first tab has the game.
  await leaveGame(list);
  await expect(notice(list)).toHaveText(/opened in another tab/);
  await lookAtPage(list);
  const before = await readDatabase(page);
  await openPastGames(list);
  await openDetails(list, "Not finished", "Not finished");
  expect(await readDatabase(page)).toEqual(before);
  await tapTimes(page, "Marco loses 1", 1);
  await expect(notice(page)).toHaveCount(0);

  await button(list, "Continue this game").tap();
  await expectLife(list, "Marco", 34);
  await tapTimes(page, "Marco loses 1", 1);
  await expect(notice(page)).toHaveText(OPENED_ELSEWHERE);
});

test("games that cannot be opened stand between the others, and can be deleted", async ({
  page,
}) => {
  const [old, newest] = THREE_GAMES;
  const middle = savedGame("damaged", { daysAgo: 1 });
  const records = [
    old,
    newest,
    { ...middle, game: { ...middle.game, players: "Anna" } },
    { id: "newer", version: 2, game: { startedAt: middle.game.startedAt - 1 } },
    { id: "nothing" },
    // The right shape, but against the rules.
    savedGame("rules", { daysAgo: 3, events: [lifeChange(1, 0)] }),
  ];
  await openListWith(page, records);
  await expectList(page, [
    NEW,
    "29 Dec 2026, 21:30Cannot be opened",
    "29 Dec 2026, 21:29Cannot be opened",
    OLD,
    "27 Dec 2026, 21:30Cannot be opened",
    "Unknown dateCannot be opened",
  ]);

  await openDetails(page, "21:29", "Cannot be opened");
  await expect(page.getByText(/^A newer version of the app/)).toBeVisible();
  await expect(page.getByRole("button")).toHaveText(["Back", "Delete game"]);
  await button(page, "Back").tap();
  await expectListPage(page);
  await openDetails(page, "Unknown date", "Cannot be opened");
  await expect(page.getByText(/^The data of this game is dam/)).toBeVisible();
  const byId = (list: { id: string }[]) =>
    list.toSorted((a, b) => a.id.localeCompare(b.id));
  expect(byId((await readDatabase(page)).records)).toEqual(byId(records));

  await askToDelete(page);
  await expect(dialog(page)).toHaveAccessibleDescription(
    /Unknown date.*It cannot be opened now/,
  );
  await button(page, "Yes, delete").tap();
  await expect(page.getByRole("listitem")).toHaveCount(5);
  await lookAtPage(page);
  await openDetails(page, "21:29", "Cannot be opened");
  await deleteGame(page);
  await expect(page.getByRole("listitem")).toHaveCount(4);
  expect(await savedIds(page)).toEqual(["damaged", "new", "old", "rules"]);
});

test("the message about the last game goes away when that game is deleted", async ({
  page,
}) => {
  await startGame(page, TWO);
  const { records } = await readDatabase(page);
  await putRecords(page, [{ ...records[0], game: { players: 1 } }]);
  await page.reload();
  await expect(notice(page)).toHaveText(/^The last game could not be opened/);
  await openPastGames(page);
  await openDetails(page, "Unknown date", "Cannot be opened");
  await deleteGame(page);
  await expect(page.getByText(/^No games yet/)).toBeVisible();
  await lookAtPage(page);
  await button(page, "Back").tap();
  await expect(button(page, "Start game")).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
});

test("the setup form is still there after the list and the details", async ({
  page,
}) => {
  await page.goto("/");
  await putRecords(page, THREE_GAMES);
  await fillPlayers(page, ["Sara", "Luca", "Giulia"]);
  await lifeField(page).fill("2x");
  await button(page, "Player 3 goes first").tap();

  await openPastGames(page);
  await openDetails(page, "Draw", "Draw");
  await button(page, "Back").tap();
  await expectListPage(page);
  await button(page, "Back").tap();
  await expectNames(page, ["Sara", "Luca", "Giulia", ""]);
  await expect(lifeField(page)).toHaveValue("2x");
  await expectGoesFirst(page, 3);
  await expect(
    page.getByRole("heading", { name: "New game", exact: true }),
  ).toBeFocused();
});

test("the back button of the browser goes one page back, and never further", async ({
  page,
}) => {
  await page.goto("about:blank");
  await openListWith(page, THREE_GAMES);
  const address = page.url();
  await openDetails(page, "Marco won", "Marco won");
  expect(page.url()).toBe(address);
  await page.goBack();
  await expectListPage(page);
  await page.goForward();
  await expect(title(page)).toHaveText("Marco won");
  await lookAtPage(page);

  // After deleting, the way forward leads nowhere.
  await deleteGame(page);
  await expectList(page, [OPEN, OLD]);
  await lookAtPage(page);
  await page.goForward();
  await lookAtPage(page);
  await expectList(page, [OPEN, OLD]);
  await page.goBack();
  await expect(button(page, "Start game")).toBeVisible();
  await page.goForward();
  await expectListPage(page);
  await openDetails(page, "Draw", "Draw");

  // A reload opens the setup screen, and the back button then leaves the app.
  await page.reload();
  await expect(button(page, "Start game")).toBeVisible();
  await lookAtPage(page);
  await page.goBack();
  expect(page.url()).toBe("about:blank");
});

test("during a game the back button leaves the app, as before", async ({
  page,
}) => {
  await page.goto("about:blank");
  await openListWith(page, THREE_GAMES);
  await openDetails(page, "Not finished", "Not finished");
  await button(page, "Continue this game").tap();
  await expectLife(page, "Marco", 35);
  await lookAtPage(page);
  await page.goForward();
  await lookAtPage(page);
  await expectLife(page, "Marco", 35);
  await page.goBack();
  expect(page.url()).toBe("about:blank");
  await page.goForward();
  await expectLife(page, "Marco", 35);
});

test("the keyboard only: list, details, history, delete and back", async ({
  page,
}) => {
  const many = Array.from({ length: 60 }, () => lifeChange(1, -1));
  await page.goto("/");
  await putRecords(page, [
    ...THREE_GAMES,
    savedGame("long", { daysAgo: 4, events: many }),
  ]);
  const { keyboard } = page;
  const lines = page.getByRole("listitem").getByRole("button");
  await button(page, "Past games").press("Enter");
  await expect(title(page)).toBeFocused();
  await expect(lines).toHaveCount(4);

  for (let i = 0; i < 4; i++) await keyboard.press("Tab");
  await expect(lines.nth(3)).toBeFocused();
  await keyboard.press("Enter");
  await expect(title(page)).toHaveText("Not finished");
  await expect(title(page)).toBeFocused();
  // The history scrolls with the page.
  await keyboard.press("End");
  await expect(history(page).last()).toBeInViewport();
  await keyboard.press("Tab");
  await expect(button(page, "Continue this game")).toBeFocused();
  await keyboard.press("Tab");
  await keyboard.press("Enter");
  await expect(lines.nth(3)).toBeFocused();

  await keyboard.press("Shift+Tab");
  await keyboard.press("Space");
  await expect(title(page)).toHaveText("Draw");
  await keyboard.press("Tab");
  await keyboard.press("Tab");
  await keyboard.press("Enter");
  await expect(button(page, "No, keep")).toBeFocused();
  await keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(button(page, "Delete game")).toBeFocused();
  await keyboard.press("Enter");
  await keyboard.press("Tab");
  await keyboard.press("Enter");
  await expect(lines).toHaveCount(3);
  await expect(title(page)).toHaveText("Past games");
  await expect(title(page)).toBeFocused();
  await button(page, "Back").press("Enter");
  await expect(
    page.getByRole("heading", { name: "New game", exact: true }),
  ).toBeFocused();
});

test("6 players, two commanders and long names fit on both pages", async ({
  page,
}) => {
  // The widest letters, without a space where the line could break.
  const names = SIX.map((name) => name.padEnd(30, "W"));
  const options = {
    names,
    commandersOf: (name: string) => [
      name.replaceAll("W", "M"),
      `2${name.slice(1)}`,
    ],
    life: 100_000,
  };
  await openListWith(page, [
    savedGame("won", { ...options, events: [concession(2), out(5), win(6)] }),
    savedGame("open", { ...options, daysAgo: 1, events: [concession(1)] }),
  ]);
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 640, height: 360 },
  ]) {
    await page.setViewportSize(viewport);
    await expectAllFits(page);
    for (const result of [`${names[5]} won`, "Not finished"]) {
      await openDetails(page, result, result);
      await expectAllFits(page);
      await askToDelete(page);
      await expectAllFits(page);
      await button(page, "No, keep").tap();
      await lookAtPage(page);
      await button(page, "Back").tap();
      await expectListPage(page);
    }
  }
});

/**
 * No text is cut off, nothing scrolls sideways, every button is large enough, and the
 * end of the page is not hidden behind the buttons at the bottom.
 */
async function expectAllFits(page: Page) {
  const problems = await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    const found: string[] = [];
    const root = document.querySelector("dialog") ?? document.body;
    for (const part of root.querySelectorAll("*")) {
      if (part.matches(".only-for-screen-readers, script")) continue;
      const { left, right, width, height } = part.getBoundingClientRect();
      const isInline = getComputedStyle(part).display === "inline";
      const isCut =
        left < 0 ||
        right > innerWidth ||
        (!isInline && part.scrollWidth > part.clientWidth + 1);
      const isSmall = part.matches("button") && (width < 44 || height < 44);
      if (isCut || isSmall) found.push(`${part.tagName} ${part.textContent}`);
    }
    const bottom = document.querySelector(".panel-bottom")!;
    const last = [...document.querySelectorAll("main li")].at(-1)!;
    const isHidden =
      last.getBoundingClientRect().bottom > bottom.getBoundingClientRect().top;
    if (isHidden) found.push("The last line is hidden");
    if (document.documentElement.scrollWidth > innerWidth) found.push("Wide");
    window.scrollTo(0, 0);
    return found;
  });
  expect(problems).toEqual([]);
}

test("300 games of 300 events: the list is quick, and keeps its place", async ({
  page,
}) => {
  const events = Array.from({ length: 299 }, (_, index) =>
    lifeChange((index % 6) + 1, -1),
  );
  const records = Array.from({ length: 300 }, (_, index) =>
    savedGame(`game-${index}`, {
      names: SIX,
      daysAgo: index,
      life: 100 + index,
      events: [...events, draw],
    }),
  );
  await page.goto("/");
  await putRecords(page, records);
  const client = await page.context().newCDPSession(page);
  // The computers that run the checks on GitHub are slow themselves: 6 there would be
  // much slower than a phone. The time with 6 is measured by hand.
  await client.send("Emulation.setCPUThrottlingRate", { rate: 2 });
  // Measured inside the page, from the tap to the first lines on the screen.
  const time = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const start = performance.now();
        const look = () =>
          document.querySelector(".game-list button")
            ? resolve(performance.now() - start)
            : requestAnimationFrame(look);
        [...document.querySelectorAll("button")]
          .find(({ textContent }) => textContent === "Past games")!
          .click();
        look();
      }),
  );
  expect(time).toBeLessThan(1000);
  await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await expect(page.getByRole("listitem")).toHaveCount(300);

  await lookAtPage(page);
  const line = page.getByRole("listitem").nth(200);
  await line.scrollIntoViewIfNeeded();
  const before = await line.boundingBox();
  await line.tap();
  await expect(page.getByText("Starting life 300.")).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await lookAtPage(page);
  await page.goBack();
  await expectListPage(page);
  await expect(line.getByRole("button")).toBeFocused();
  expect(await line.boundingBox()).toEqual(before);
});

test("a late answer about an old game does not touch the game on the screen", async ({
  page,
}) => {
  await page.clock.install();
  await startGame(page, TWO);
  await expect.poll(() => savedIds(page)).toHaveLength(1);
  const helper = await openHelper(page);
  const release = await keepDatabaseBusy(helper);
  await endWith(page, "Draw");
  await expect(title(page)).toHaveText(DRAW);
  await lookAtPage(page);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);
  await fillPlayers(page, ["Sara", "Marco"]);
  await button(page, "Start game").tap();
  await expectStarted(page, ["Sara", "Marco"]);
  await lookAtPage(page);
  await tapTimes(page, "Sara loses 1", 1);

  // First "too slow", which is also true for this game, and then "saved".
  await page.clock.runFor(5000);
  await expectLife(page, "Sara", 39);
  await expect(notice(page)).toHaveText(/^Saving did not work/);
  await release();
  await expect(notice(page)).toHaveCount(0);
  await expect.poll(() => savedIds(helper)).toHaveLength(2);
  await expectLife(page, "Sara", 39);
  await leaveGame(page);
  await expectNames(page, ["Sara", "Marco"]);
  await expect(notice(page)).toHaveCount(0);
});

test("while an earlier result is not saved, no message offers a reload", async ({
  page,
}) => {
  await page.clock.install();
  await startGame(page, TWO);
  await expect.poll(() => savedIds(page)).toHaveLength(1);
  const helper = await openHelper(page);
  const release = await keepDatabaseBusy(helper);
  await endWith(page, "Draw");
  await expect(title(page)).toHaveText(DRAW);
  await lookAtPage(page);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);
  await button(page, "Start game").tap();
  await expectStarted(page, TWO);
  await lookAtPage(page);
  await leaveGame(page);
  await page.clock.runFor(5000);
  // The second game may never have been saved, so it only "may" open again.
  await expect(notice(page)).toHaveText(
    "The game could not be deleted. It may open again when you reload. The result of an earlier game is not saved yet. Keep this page open, or it is lost.",
  );
  await expect(button(page, "Reload")).toHaveCount(0);
  await release();
  await expect(notice(page)).toHaveCount(0);
  await expect.poll(() => savedIds(helper)).toHaveLength(1);
});

test("'opened in another tab' stays after a later save gets no answer", async ({
  page,
}) => {
  await page.clock.install();
  await startGame(page, TWO);
  await expect.poll(() => savedIds(page)).toHaveLength(1);
  const other = await page.context().newPage();
  await other.goto("/");
  await expectStarted(other, TWO);

  // Two changes are on their way. Only the first one gets its answer.
  const release = await keepDatabaseBusy(other);
  await tapTimes(page, "Anna loses 1", 1);
  await holdBackRefusals(page);
  await tapTimes(page, "Marco loses 1", 1);
  await release();
  await expect(notice(page)).toHaveText(OPENED_ELSEWHERE);
  await page.clock.runFor(5000);
  await lookAtPage(page);
  await expect(notice(page)).toHaveText(OPENED_ELSEWHERE);
});
