import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { chooseFile, copyFile, copyStatus, LOADED_ONE } from "./copiesPage";
import {
  endWith,
  expectLife,
  SIX,
  startGame,
  tapTimes,
  undoEnd,
} from "./gamePage";
import {
  concession,
  deleteGame,
  draw,
  expectAllFits,
  expectListPage,
  lifeChange,
  openDetails,
  openPastGames,
  out,
  savedGame,
  title,
  win,
} from "./pastGamesPage";
import {
  catchNextSave,
  keepDatabaseBusy,
  openHelper,
  openWithoutGame,
  putRecords,
  readDatabaseWithMarks,
} from "./savedGames";
import {
  addPartner,
  button,
  chooseFirst,
  expectGoesFirst,
  expectNames,
  expectStarted,
  fillPlayers,
  lifeField,
  lookAtPage,
  secondCommanderField,
} from "./setupPage";

test.use({ timezoneId: "Europe/Rome" });

const TWO = ["Anna", "Marco"];

/** Two finished games of Anna and Marco: Marco won one, the other is a draw. */
const FINISHED = [
  savedGame("won", { events: [lifeChange(1, -3), win(2)] }),
  savedGame("draw", { daysAgo: 1, events: [draw] }),
];
const UNFINISHED = savedGame("open", {
  daysAgo: 2,
  events: [lifeChange(2, -5)],
});
const MARCO_FIRST = [line("Marco", 1, 2, 50), line("Anna", 0, 2, 0)];

/** What a line says, without a space between its parts. */
function line(name: string, wins: number, games: number, percent: number) {
  const winWord = wins === 1 ? "win" : "wins";
  const gameWord = games === 1 ? "game" : "games";
  return `${name}${wins} ${winWord} in ${games} ${gameWord}Win rate ${percent}%`;
}

function withCommanders(players: string[]) {
  return [...players, ...players.map((text) => `Commander of ${text}`)];
}

async function openStatistics(page: Page) {
  await button(page, "Statistics").tap();
  await expect(title(page)).toHaveText("Statistics");
  await lookAtPage(page);
}

async function goBackToSetup(page: Page) {
  await button(page, "Back").tap();
  await expect(button(page, "Start game")).toBeVisible();
  await lookAtPage(page);
}

/** The lines of both lists: first the players, then the commanders. */
async function expectLines(page: Page, lines: string[]) {
  await expect(page.getByRole("listitem")).toHaveText(lines);
}

/** Opens the app, puts these games in the database, and goes to the statistics. */
async function openStatisticsWith(page: Page, records: object[]) {
  await page.goto("/");
  await expect(button(page, "Start game")).toBeVisible();
  await putRecords(page, records);
  await openStatistics(page);
}

function notice(page: Page) {
  return page.getByRole("alert").getByRole("paragraph");
}

const noGames = (page: Page) => page.getByText(/^No finished games yet\./);

/** Goes from the result to the setup screen. */
async function leaveResult(page: Page) {
  await button(page, "New game").tap();
  await expect(button(page, "Start game")).toBeVisible();
  await lookAtPage(page);
}

test("games that were played are in the numbers, also after undo", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 3);
  await endWith(page, "Marco won");
  await expect(title(page)).toHaveText("Marco wins the game");
  await lookAtPage(page);
  await leaveResult(page);
  await openStatistics(page);
  await expect(page.getByRole("heading")).toHaveText([
    "Statistics",
    "Players",
    "Commanders",
  ]);
  await expectLines(
    page,
    withCommanders([line("Marco", 1, 1, 100), line("Anna", 0, 1, 0)]),
  );
  await goBackToSetup(page);

  // The same players again, but Anna has a partner now.
  await addPartner(page, 1).tap();
  await secondCommanderField(page, 1).fill("Thrasios");
  await chooseFirst(page);
  await button(page, "Start game").tap();
  await expectStarted(page, TWO);
  await lookAtPage(page);
  await endWith(page, "Marco won");
  await expect(title(page)).toHaveText("Marco wins the game");
  await lookAtPage(page);
  const other = await openWithoutGame(context);
  await openStatistics(other);
  await expect(other.getByRole("listitem").first()).toHaveText(
    line("Marco", 2, 2, 100),
  );

  await undoEnd(page, "Marco wins the game");
  await goBackToSetup(other);
  await openStatistics(other);
  await expect(other.getByRole("listitem").first()).toHaveText(
    line("Marco", 1, 1, 100),
  );

  await endWith(page, "Anna won");
  await expect(title(page)).toHaveText("Anna wins the game");
  await lookAtPage(page);
  await leaveResult(page);
  await openStatistics(page);
  await expectLines(page, [
    line("Anna", 1, 2, 50),
    line("Marco", 1, 2, 50),
    line("Commander of Marco", 1, 2, 50),
    line("Commander of Anna + Thrasios", 1, 1, 100),
    line("Commander of Anna", 0, 1, 0),
  ]);
});

test("the numbers wait for the last game while it is still being saved", async ({
  page,
}) => {
  await page.clock.install();
  await startGame(page, TWO);
  const release = await keepDatabaseBusy(await openHelper(page));
  await endWith(page, "Marco won");
  await expect(title(page)).toHaveText("Marco wins the game");
  await lookAtPage(page);
  await leaveResult(page);
  await openStatistics(page);
  await expect(page.getByText("Loading…")).toBeVisible();
  // Looks only once: it must not say this for a moment either.
  expect(await noGames(page).isVisible()).toBe(false);
  await page.clock.runFor(5000);
  await expect(notice(page)).toHaveText(/^Saved games cannot be loaded/);
  await button(page, "Try again").tap();
  await expect(page.getByText("Loading…")).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  await release();
  await expectLines(
    page,
    withCommanders([line("Marco", 1, 1, 100), line("Anna", 0, 1, 0)]),
  );
});

test("a result that is saved only at the second try is in the numbers", async ({
  page,
}) => {
  await startGame(page, TWO);
  const failSave = await catchNextSave(page);
  await endWith(page, "Marco won");
  await expect(title(page)).toHaveText("Marco wins the game");
  await lookAtPage(page);
  await leaveResult(page);
  // The first try is still running. A page that reads the games now would come before the
  // second one, and miss the result.
  await openStatistics(page);
  await expect(page.getByText("Loading…")).toBeVisible();
  await failSave();
  await expectLines(
    page,
    withCommanders([line("Marco", 1, 1, 100), line("Anna", 0, 1, 0)]),
  );
});

test("the numbers follow a deleted game and a loaded copy", async ({
  page,
}) => {
  await openStatisticsWith(page, FINISHED);
  await expectLines(page, withCommanders(MARCO_FIRST));
  await goBackToSetup(page);

  await openPastGames(page);
  await openDetails(page, "Marco won", "Marco won");
  await deleteGame(page);
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await lookAtPage(page);
  await goBackToSetup(page);
  await openStatistics(page);
  await expectLines(
    page,
    withCommanders([line("Anna", 0, 1, 0), line("Marco", 0, 1, 0)]),
  );
  await goBackToSetup(page);

  await openPastGames(page);
  const loaded = savedGame("loaded", {
    names: ["ANNA", "Sara"],
    events: [win(1)],
  });
  await chooseFile(page, copyFile([loaded]));
  await expect(copyStatus(page)).toHaveText(LOADED_ONE);
  await goBackToSetup(page);
  await openStatistics(page);
  await expectLines(
    page,
    withCommanders([
      line("ANNA", 1, 2, 50),
      line("Marco", 0, 1, 0),
      line("Sara", 0, 1, 0),
    ]),
  );
});

test("the back button, 'Back' and a reload lead to the setup screen", async ({
  page,
}) => {
  await page.goto("about:blank");
  await page.goto("/");
  await putRecords(page, FINISHED);
  const address = page.url();
  await fillPlayers(page, ["Sara", "Luca", "Giulia"]);
  await lifeField(page).fill("2x");
  await button(page, "Player 3 goes first").tap();
  const expectForm = async () => {
    await expectNames(page, ["Sara", "Luca", "Giulia", ""]);
    await expect(lifeField(page)).toHaveValue("2x");
    await expectGoesFirst(page, 3);
    await expect(
      page.getByRole("heading", { name: "New game", exact: true }),
    ).toBeFocused();
    await lookAtPage(page);
  };

  await openStatistics(page);
  await expect(title(page)).toBeFocused();
  expect(page.url()).toBe(address);
  await page.goBack();
  await expectForm();
  await page.goForward();
  await expect(title(page)).toHaveText("Statistics");
  await expectLines(page, withCommanders(MARCO_FIRST));
  await lookAtPage(page);
  await button(page, "Back").tap();
  await expectForm();

  // Past games after the statistics, and the other way round.
  await openPastGames(page);
  await openDetails(page, "Draw", "Draw");
  await page.goBack();
  await expectListPage(page);
  await page.goBack();
  await expectForm();
  await openStatistics(page);

  // No step is left over: the next one back leaves the app.
  await page.reload();
  await expect(button(page, "Start game")).toBeVisible();
  await lookAtPage(page);
  await page.goBack();
  expect(page.url()).toBe("about:blank");
});

test("a reload of the details still goes back both steps", async ({ page }) => {
  await page.goto("about:blank");
  await openStatisticsWith(page, FINISHED);
  await goBackToSetup(page);
  await openPastGames(page);
  await openDetails(page, "Draw", "Draw");
  await page.reload();
  await expect(button(page, "Start game")).toBeVisible();
  await lookAtPage(page);
  await page.goBack();
  expect(page.url()).toBe("about:blank");
});

test("without a finished game the page says so", async ({ page }) => {
  await openStatisticsWith(page, []);
  await expect(noGames(page)).toBeVisible();
  await expectLines(page, []);
  await goBackToSetup(page);

  await putRecords(page, [
    UNFINISHED,
    savedGame("last one", { events: [out(1)] }),
  ]);
  await openStatistics(page);
  await expect(noGames(page)).toBeVisible();
  await expectLines(page, []);
  await expect(page.getByRole("heading")).toHaveText(["Statistics"]);
  await expect(notice(page)).toHaveCount(0);
});

test("the page says how many games cannot be read", async ({ page }) => {
  await openStatisticsWith(page, [{ id: "nothing" }]);
  const one =
    "1 saved game cannot be opened, so it is missing from the numbers.";
  await expect(page.getByText(one)).toBeVisible();
  await expect(noGames(page)).toBeVisible();
  await goBackToSetup(page);

  await putRecords(page, [
    ...FINISHED,
    UNFINISHED,
    { id: "newer", version: 2 },
  ]);
  await openStatistics(page);
  await expect(
    page.getByText(
      "2 saved games cannot be opened, so they are missing from the numbers.",
    ),
  ).toBeVisible();
  await expect(noGames(page)).toHaveCount(0);
  await expectLines(page, withCommanders(MARCO_FIRST));
});

test("a failure is not an empty page, and can be tried again", async ({
  page,
}) => {
  await page.goto("/");
  await putRecords(page, FINISHED);
  await page.evaluate(() => {
    const stores = IDBObjectStore.prototype;
    const { getAll } = stores;
    stores.getAll = () => {
      throw new DOMException("Broken", "UnknownError");
    };
    Object.assign(window, { repair: () => (stores.getAll = getAll) });
  });
  await openStatistics(page);
  const failed = "Saved games cannot be loaded right now. Nothing was deleted.";
  await expect(notice(page)).toHaveText(failed);
  await expect(noGames(page)).toHaveCount(0);
  await button(page, "Try again").tap();
  await expect(notice(page)).toHaveText(failed);
  await expect(title(page)).toBeFocused();
  await page.evaluate(() =>
    (window as unknown as { repair: () => void }).repair(),
  );
  await button(page, "Try again").tap();
  await expectLines(page, withCommanders(MARCO_FIRST));
  await expect(notice(page)).toHaveCount(0);
});

test("the numbers appear once, when all games are loaded", async ({ page }) => {
  await page.goto("/");
  await putRecords(
    page,
    Array.from({ length: 70 }, (_, index) =>
      savedGame(`game-${index}`, {
        daysAgo: index,
        events: [index < 35 ? win(1) : win(2)],
      }),
    ),
  );
  // Every state of the page that shows numbers, however short.
  await page.evaluate(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const lists = document.querySelector(".win-rates");
      if (lists) seen.add(lists.textContent);
    }).observe(document, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await openStatistics(page);
  await expectLines(
    page,
    withCommanders([line("Anna", 35, 70, 50), line("Marco", 35, 70, 50)]),
  );
  const seen = await page.evaluate(
    () => (window as unknown as { seen: Set<string> }).seen.size,
  );
  expect(seen).toBe(1);
});

test("the page changes nothing on the device, and takes no game", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Marco loses 1", 1);
  await putRecords(page, FINISHED);
  const other = await openWithoutGame(context);
  const before = await readDatabaseWithMarks(page);
  await openStatistics(other);
  await expectLines(other, withCommanders(MARCO_FIRST));
  expect(await readDatabaseWithMarks(page)).toEqual(before);

  await tapTimes(page, "Marco loses 1", 1);
  await expectLife(page, "Marco", 38);
  await expect(notice(page)).toHaveCount(0);
  await page.reload();
  await expectLife(page, "Marco", 38);
});

test("long names and pairs fit, and the setup screen has room for both buttons", async ({
  page,
}) => {
  // The widest letters, without a space where the line could break.
  const names = SIX.map((name) => name.padEnd(30, "W"));
  const records = [
    savedGame("won", {
      names,
      commandersOf: (name) => [
        name.replaceAll("W", "M"),
        `2${name.slice(1).replaceAll("W", "M")}`,
      ],
      events: [concession(2), win(6)],
    }),
    { id: "nothing" },
  ];
  await page.goto("/");
  await putRecords(page, records);
  const setupIsWide = () =>
    page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(await setupIsWide()).toBe(false);
  for (const name of ["Past games", "Statistics"]) {
    const box = await button(page, name).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  }
  await openStatistics(page);
  await expect(page.getByRole("listitem")).toHaveCount(12);
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 640, height: 360 },
  ]) {
    await page.setViewportSize(viewport);
    await expectAllFits(page);
  }
});

test("the keyboard only: open, read to the end, and go back", async ({
  page,
}) => {
  await page.goto("/");
  await putRecords(page, [
    savedGame("six", { names: SIX, events: [win(1)] }),
    savedGame("two", { events: [win(1)] }),
  ]);
  const { keyboard } = page;
  await button(page, "Past games").focus();
  await keyboard.press("Tab");
  await expect(button(page, "Statistics")).toBeFocused();
  await keyboard.press("Enter");
  await expect(title(page)).toHaveText("Statistics");
  await expect(title(page)).toBeFocused();
  const lines = page.getByRole("listitem");
  await expect(lines).toHaveCount(12);
  await expect(lines.last()).not.toBeInViewport();
  await keyboard.press("End");
  await expect(lines.last()).toBeInViewport({ ratio: 1 });
  await keyboard.press("Tab");
  await expect(button(page, "Back")).toBeFocused();
  await keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "New game", exact: true }),
  ).toBeFocused();
});
