import { expect, test } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";
import {
  answer,
  area,
  closePanel,
  dialog,
  endWith,
  expectHistory,
  expectInGame,
  expectLife,
  expectMarks,
  expectNoQuestion,
  expectQuestion,
  expectResult,
  expectWaiting,
  expectWinnerQuestion,
  fingerOn,
  inDialog,
  openEndGame,
  openPanel,
  plusDamage,
  pressTimes,
  SIX,
  startGame,
  takeOut,
  tapTimes,
  undoEnd,
  useFingers,
} from "./gamePage";
import {
  catchNextSave,
  changeRecord,
  clearSiteData,
  holdBackAnswers,
  keepDatabaseBusy,
  makeSavingFail,
  makeSavingFailFromStart,
  readDatabase,
} from "./savedGames";
import {
  button,
  chooseFirst,
  expectNames,
  expectNobodyGoesFirst,
  expectStarted,
  leaveGame,
  lifeField,
  lookAtPage,
} from "./setupPage";

const TWO = ["Anna", "Marco"];
const EMPTY = ["", "", "", ""];
const DRAW = "The game ends in a draw";

const NOT_SAVED =
  "Saving did not work. Keep this page open, or the last changes are lost.";
const OPENED_ELSEWHERE =
  "This game was opened in another tab. Changes made here are not saved.";

/** The message about saving. There is never more than one. */
function notice(page: Page) {
  return page.getByRole("alert").getByRole("paragraph");
}

/** How many events each saved game has. */
async function savedEvents(page: Page) {
  const { records } = await readDatabase(page);
  return records.map(({ game }) => game.events.length);
}

test("a reload in the middle of a game keeps everything", async ({ page }) => {
  await startGame(page);
  await tapTimes(page, "Anna gains 1", 2);
  await openPanel(page, "Marco");
  await pressTimes(plusDamage(page, "Marco", "Sara"), 5);
  await pressTimes(inDialog(page, "Marco gets 1 poison"), 3);
  await closePanel(page);
  await takeOut(page, "Luca", "concedes");

  await page.reload();
  await expectLife(page, "Anna", 42);
  await expectLife(page, "Marco", 35);
  await expectMarks(page, "Marco", 5, 3);
  await expectInGame(page, "Luca", false);
  await expect(area(page, "Luca")).toContainText("Conceded");
  await expect(area(page, "Anna")).toContainText("Goes first");
  const lines = [
    "Marco gets 3 poison, now at 3",
    "Marco takes 5 from Commander of Sara, now at 35",
    "Anna gains 2, now at 42",
  ];
  await expectHistory(page, ["Luca concedes", ...lines]);

  await button(page, "Undo").tap();
  await expectInGame(page, "Luca", true);
  await button(page, "Undo").tap();
  await expectMarks(page, "Marco", 5, 0);
  await page.reload();
  await expectHistory(page, lines.slice(1));
  await expect(notice(page)).toHaveCount(0);
});

test("a reload right after a tap counts it once", async ({ page }) => {
  await startGame(page);
  await tapTimes(page, "Anna loses 1", 3);
  await page.reload();
  await expectLife(page, "Anna", 37);
  await expectHistory(page, ["Anna loses 3, now at 37"]);

  await tapTimes(page, "Marco loses 1", 1);
  await page.reload();
  await expectLife(page, "Marco", 39);
  await button(page, "Undo").tap();
  await page.reload();
  await expectLife(page, "Marco", 40);
  await expectHistory(page, ["Anna loses 3, now at 37"]);

  // In the middle of a group that was already saved, and with a second one.
  await tapTimes(page, "Anna loses 1", 2);
  await expect.poll(() => savedEvents(page)).toEqual([2]);
  await expectWaiting(page, "Anna", "-2");
  await tapTimes(page, "Marco gains 1", 1);
  await tapTimes(page, "Anna loses 1", 1);
  await page.reload();
  const lines = [
    "Anna loses 3, now at 34",
    "Marco gains 1, now at 41",
    "Anna loses 3, now at 37",
  ];
  await expectHistory(page, lines);

  // Undo right after a tap.
  await tapTimes(page, "Marco gains 1", 1);
  await button(page, "Undo").tap();
  await page.reload();
  await expectHistory(page, lines);
});

test("two taps at the same time, right after opening a game, are both saved", async ({
  page,
}) => {
  await startGame(page, TWO);
  await page.reload();
  await expectStarted(page, TWO);
  await lookAtPage(page);

  // No tap may wait for the answer to the one before.
  await holdBackAnswers(page);
  const fingers = await useFingers(page);
  await fingers.down(
    await fingerOn(page, "Anna loses 1", 1),
    await fingerOn(page, "Marco loses 1", 2),
  );
  await fingers.up();
  await expectLife(page, "Anna", 39);
  await expectLife(page, "Marco", 39);
  await page.reload();
  await expectLife(page, "Anna", 39);
  await expectLife(page, "Marco", 39);
});

test("a write that the page could not finish leaves the state before it", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 1);
  await expect.poll(() => savedEvents(page)).toEqual([1]);

  const other = await context.newPage();
  await other.goto("/");
  await expectLife(other, "Anna", 39);
  const release = await keepDatabaseBusy(other);
  await tapTimes(page, "Anna loses 1", 1);
  await page.close();
  await release();

  // The tap was still on its way, so it may be missing, but nothing is broken.
  await other.reload();
  await expect(area(other, "Anna").getByRole("status")).toHaveText(/^3[89]$/);
  await expect(notice(other)).toHaveCount(0);
});

test("a question without an answer comes back, and 'Keep playing' stays", async ({
  page,
}) => {
  await startGame(page, TWO, 3);
  await pressTimes(button(page, "Anna loses 1"), 3);
  await expectQuestion(page, "Anna", ["0 life"]);
  await page.reload();
  await expectQuestion(page, "Anna", ["0 life"]);
  await answer(page, "Keep playing");
  await expectNoQuestion(page);
  await page.reload();
  await expectLife(page, "Anna", 0);
  await expectNoQuestion(page);

  await takeOut(page, "Anna");
  await expectWinnerQuestion(page, "Marco");
  await page.reload();
  await expectWinnerQuestion(page, "Marco");
  await answer(page, "Keep playing");
  await expectNoQuestion(page);
  await page.reload();
  await expectInGame(page, "Anna", false);
  await expectNoQuestion(page);
});

test("the result stays after a reload, with undo and a new game", async ({
  page,
}) => {
  const rows: Parameters<typeof expectResult>[2] = [
    [1, "Marco"],
    [2, "Anna"],
  ];
  await startGame(page, TWO, 25);
  await endWith(page, "Marco won");
  await expectResult(page, "Marco wins the game", rows);
  await page.reload();
  await expectResult(page, "Marco wins the game", rows);

  await undoEnd(page, "Marco wins the game");
  await page.reload();
  await expectLife(page, "Anna", 25);
  await endWith(page, "Marco won");
  await expectResult(page, "Marco wins the game", rows);
  await page.reload();
  await expectResult(page, "Marco wins the game", rows);

  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await expect(lifeField(page)).toHaveValue("25");
  await expectNobodyGoesFirst(page);

  await expect
    .poll(async () => (await readDatabase(page)).openGameId)
    .toBeUndefined();
  await page.reload();
  await expectNames(page, EMPTY);
  expect(await savedEvents(page)).toEqual([1]);
});

test("two games in a row are both saved, and leaving deletes only the second", async ({
  page,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 2);
  await endWith(page, "Draw");
  await expectResult(page, DRAW, [
    [1, "Anna"],
    [1, "Marco"],
  ]);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);
  const [first] = (await readDatabase(page)).records;
  expect(first.game.events.map(({ type }) => type)).toEqual([
    "life-change",
    "game-end",
  ]);

  await chooseFirst(page);
  await button(page, "Start game").tap();
  await expectStarted(page, TWO);
  await lookAtPage(page);
  // Also before anything has happened in it.
  await page.reload();
  await expectStarted(page, TWO);
  await expectHistory(page, []);
  await tapTimes(page, "Marco loses 1", 1);
  await expect
    .poll(async () => (await savedEvents(page)).toSorted())
    .toEqual([1, 2]);
  const { records, openGameId } = await readDatabase(page);
  expect(openGameId).not.toBe(first.id);
  expect(records).toContainEqual(first);

  await openEndGame(page);
  await inDialog(page, "Leave without a result").tap();
  await expect(dialog(page)).toHaveAccessibleDescription(
    "This game will be deleted. Your other games stay saved.",
  );
  await lookAtPage(page);
  await inDialog(page, "No, keep playing").tap();
  await expect(dialog(page)).toHaveCount(0);
  await page.reload();
  await expectLife(page, "Marco", 39);

  await leaveGame(page);
  await expectNames(page, TWO);
  await expect.poll(() => readDatabase(page)).toEqual({ records: [first] });
  await page.reload();
  await expectNames(page, EMPTY);
  await expect(notice(page)).toHaveCount(0);
});

test("a late save of a game that was left does not change which game is open", async ({
  page,
}) => {
  await startGame(page, TWO);
  await expect.poll(() => savedEvents(page)).toEqual([0]);
  const first = (await readDatabase(page)).openGameId;

  // The end of the first game fails only when the second one has started.
  const failSave = await catchNextSave(page);
  await endWith(page, "Draw");
  await expectResult(page, DRAW, [
    [1, "Anna"],
    [1, "Marco"],
  ]);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);
  await chooseFirst(page);
  await button(page, "Start game").tap();
  await expectStarted(page, TWO);
  await failSave();

  await expect
    .poll(async () => (await savedEvents(page)).toSorted())
    .toEqual([0, 1]);
  const { records, openGameId } = await readDatabase(page);
  expect(openGameId).not.toBe(first);
  expect(records.map(({ id }) => id)).toContain(openGameId);
  await page.reload();
  await expectStarted(page, TWO);
  await expectHistory(page, []);
});

test("without a storage the app says so, and a game can be played", async ({
  page,
  context,
}) => {
  // A game that was saved before must survive.
  await startGame(page, TWO);
  const before = await readDatabase(page);

  const other = await context.newPage();
  const errors: Error[] = [];
  other.on("pageerror", (error) => errors.push(error));
  await other.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { value: undefined });
  });
  await startGame(other, SIX);
  await expect(notice(other)).toHaveText(NOT_SAVED);
  await button(other, "OK").tap();
  await expect(notice(other)).toHaveCount(0);
  await expect(other.getByRole("heading", { level: 1 })).toBeFocused();
  await tapTimes(other, "Anna loses 1", 1);
  await expectLife(other, "Anna", 39);
  await expect(notice(other)).toHaveCount(0);

  await leaveGame(other);
  await expectNames(other, SIX);
  await expect(notice(other)).toHaveCount(0);
  await other.reload();
  await expect(notice(other)).toHaveText(/^Saved games cannot be opened/);
  expect(errors).toEqual([]);
  expect(await readDatabase(page)).toEqual(before);
});

test("a save that fails is made up for by the next change", async ({
  page,
}) => {
  await startGame(page, SIX);
  await expect.poll(() => savedEvents(page)).toEqual([0]);
  await makeSavingFail(page, true);
  await button(page, "Anna loses 1").tap();
  await expect(notice(page)).toHaveText(NOT_SAVED);

  // It takes no focus, everything still fits, and the text is not cut off.
  await expect(button(page, "Anna loses 1")).toBeFocused();
  const sizes = await page.evaluate(() => {
    const { scrollWidth, scrollHeight } = document.documentElement;
    const text = document.querySelector('[role="alert"] p')!;
    const isCut = text.scrollWidth > text.clientWidth;
    return { scrollWidth, scrollHeight, isCut };
  });
  expect(sizes).toEqual({ scrollWidth: 360, scrollHeight: 640, isCut: false });
  const box = await button(page, "OK").boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  expect(await savedEvents(page)).toEqual([0]);

  await makeSavingFail(page, false);
  await button(page, "Marco loses 1").tap();
  await expect(notice(page)).toHaveCount(0);
  await page.reload();
  await expectLife(page, "Anna", 39);
  await expectLife(page, "Marco", 39);
});

for (const { kind, changes, message } of [
  {
    kind: "is damaged",
    changes: { game: { players: "Anna" } },
    message: /because its data is damaged/,
  },
  {
    kind: "comes from a newer version",
    changes: { version: 2, game: { rounds: [] } },
    message: /because a newer version of the app saved it/,
  },
]) {
  test(`a game that ${kind} stays as it is, and the app opens`, async ({
    page,
  }) => {
    await startGame(page, TWO);
    const record = await changeRecord(page, changes);
    await page.reload();
    await expect(notice(page)).toHaveText(message);
    await expectNames(page, EMPTY);
    expect((await readDatabase(page)).records).toEqual([record]);

    await startGame(page, TWO);
    await expect(notice(page)).toHaveCount(0);
    const { records } = await readDatabase(page);
    expect(records).toHaveLength(2);
    expect(records).toContainEqual(record);
  });
}

test("a game that can be read but not taken opens, and is saved later", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  await button(page, "Anna loses 1").tap();
  await expect.poll(() => savedEvents(page)).toEqual([1]);
  const before = await readDatabase(page);

  const full = await context.newPage();
  await makeSavingFailFromStart(full);
  await full.goto("/");
  await expectLife(full, "Anna", 39);
  await expect(notice(full)).toHaveText(NOT_SAVED);
  await lookAtPage(full);
  await button(full, "Anna loses 1").tap();
  await expectLife(full, "Anna", 38);
  await expect(notice(full)).toHaveText(NOT_SAVED);
  expect(await readDatabase(page)).toEqual(before);

  // The change that works brings the failed one with it, and takes the game.
  await makeSavingFail(full, false);
  await button(full, "Marco loses 1").tap();
  await expect(notice(full)).toHaveCount(0);
  await button(full, "Marco loses 1").tap();
  await button(page, "Anna loses 1").tap();
  await expect(notice(page)).toHaveText(OPENED_ELSEWHERE);
  await button(page, "Reload").tap();
  await expectLife(page, "Anna", 38);
  await expectLife(page, "Marco", 38);
});

test("a game that could not be taken never overwrites newer changes", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  await expect.poll(() => savedEvents(page)).toEqual([0]);
  const full = await context.newPage();
  await makeSavingFailFromStart(full);
  await full.goto("/");
  await expect(notice(full)).toHaveText(NOT_SAVED);
  await lookAtPage(full);

  // The first tab still has the game, and goes on with it.
  await button(page, "Anna loses 1").tap();
  await expect.poll(() => savedEvents(page)).toEqual([1]);
  const before = await readDatabase(page);
  await makeSavingFail(full, false);
  await button(full, "Marco loses 1").tap();
  await expect(notice(full)).toHaveText(OPENED_ELSEWHERE);
  expect(await readDatabase(page)).toEqual(before);
  await expect(notice(page)).toHaveCount(0);
});

test("after the data of the browser was cleared, the game is saved again", async ({
  page,
}) => {
  await startGame(page, TWO);
  await button(page, "Anna loses 1").tap();
  await expect.poll(() => savedEvents(page)).toEqual([1]);
  for (const [life, isReloaded] of [
    [38, false],
    [37, true],
  ] as const) {
    if (isReloaded) {
      await page.reload();
      await expectLife(page, "Anna", 38);
      await lookAtPage(page);
    }
    await clearSiteData(page);
    await button(page, "Anna loses 1").tap();
    await expectLife(page, "Anna", life);
    await expect.poll(() => savedEvents(page)).toHaveLength(1);
    await expect(notice(page)).toHaveCount(0);
  }
  await page.reload();
  await expectLife(page, "Anna", 37);
});

test("the same game in two tabs: the older one never overwrites the newer", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  const other = await context.newPage();
  await other.goto("/");
  await expectStarted(other, TWO);

  // Opening it was enough: the newer tab has the game now.
  const { records: untouched } = await readDatabase(page);
  await button(page, "Anna loses 1").tap();
  await expect(notice(page)).toHaveText(OPENED_ELSEWHERE);
  await button(page, "Anna loses 1").tap();
  await expectLife(page, "Anna", 38);
  expect((await readDatabase(page)).records).toEqual(untouched);
  await button(other, "Marco gains 1").tap();
  await expect.poll(() => savedEvents(page)).toEqual([1]);
  await expect(notice(other)).toHaveCount(0);

  // A reload takes the game back, with everything that the other tab has saved.
  await button(page, "Reload").tap();
  await expectLife(page, "Marco", 41);
  await expectHistory(page, ["Marco gains 1, now at 41"]);
  await button(page, "Anna loses 1").tap();
  await expect.poll(() => savedEvents(page)).toEqual([2]);

  // Now the other tab is the older one, although it has saved this game before. It
  // must not delete the game either.
  const { records } = await readDatabase(page);
  await tapTimes(other, "Marco gains 1", 2);
  await expect(notice(other)).toHaveText(OPENED_ELSEWHERE);
  expect((await readDatabase(page)).records).toEqual(records);
  await leaveGame(other);
  await expect(notice(other)).toHaveText(/opened in another tab/);
  expect(await savedEvents(page)).toEqual([2]);
  await lookAtPage(other);
  await button(other, "Reload").tap();
  await expectLife(other, "Anna", 39);
  await expectLife(other, "Marco", 41);
});

test("two tabs that load at the same moment: only one of them has the game", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  await expect.poll(() => savedEvents(page)).toEqual([0]);
  const release = await keepDatabaseBusy(page);
  const tabs = [await context.newPage(), await context.newPage()];
  for (const tab of tabs) {
    await tab.goto("/");
    await expect(tab.getByText("Loading…")).toBeVisible();
  }
  await release();
  for (const tab of tabs) {
    await expectStarted(tab, TWO);
    await lookAtPage(tab);
    await button(tab, "Anna loses 1").tap();
  }
  const words = () =>
    Promise.all(tabs.map((tab) => notice(tab).allTextContents()));
  await expect
    .poll(async () => (await words()).flat())
    .toEqual([OPENED_ELSEWHERE]);
  await expect.poll(() => savedEvents(page)).toEqual([1]);
});

test("a page that is closed while it is loading does not take the game", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  await expect.poll(() => savedEvents(page)).toEqual([0]);
  const release = await keepDatabaseBusy(page);
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.getByText("Loading…")).toBeVisible();
  await other.close();
  await release();
  await button(page, "Anna loses 1").tap();
  await expect.poll(() => savedEvents(page)).toEqual([1]);
  await expect(notice(page)).toHaveCount(0);
});

test("an open tab does not stop a newer version from changing the database", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  const newer = await context.newPage();
  await newer.goto("/");
  await expectStarted(newer, TWO);
  const result = await newer.evaluate(
    () =>
      new Promise((resolve) => {
        const opening = indexedDB.open("komanda", 2);
        opening.onsuccess = () => {
          opening.result.close();
          resolve("changed");
        };
        opening.onblocked = () => resolve("blocked");
      }),
  );
  expect(result).toBe("changed");
  await button(page, "Anna loses 1").tap();
  await expect(notice(page)).toHaveText(NOT_SAVED);
  await expectLife(page, "Anna", 39);
});

test("a slow start shows neither the setup screen nor a button", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  await expect.poll(() => savedEvents(page)).toEqual([0]);
  const release = await keepDatabaseBusy(page);

  const slow = await context.newPage();
  await slow.addInitScript(() => {
    const seen = new Set<string>();
    Object.assign(window, { seenTitles: seen });
    new MutationObserver(() => {
      for (const { textContent } of document.querySelectorAll("h1")) {
        seen.add(textContent);
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await slow.goto("/");
  await expect(slow.getByText("Loading…")).toBeVisible();
  await expect(slow.getByRole("button")).toHaveCount(0);
  await expect(slow.getByRole("textbox")).toHaveCount(0);
  await expect(slow.getByRole("combobox")).toHaveCount(0);
  await slow.touchscreen.tap(90, 200);
  await release();

  await expectStarted(slow, TWO);
  const seen = await slow.evaluate(() => [
    ...(window as unknown as { seenTitles: Set<string> }).seenTitles,
  ]);
  expect(seen).toEqual(["Game"]);
});

test("loading that gets no answer ends with a message, and does nothing later", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  await expect.poll(() => savedEvents(page)).toEqual([0]);
  const before = await readDatabase(page);
  const release = await keepDatabaseBusy(page);

  const slow = await context.newPage();
  await slow.clock.install();
  await slow.goto("/");
  await expect(slow.getByText("Loading…")).toBeVisible();
  await slow.clock.runFor(5000);
  await expect(notice(slow)).toHaveText(/^Saved games cannot be opened/);
  await expectNames(slow, EMPTY);

  // The first tab still has the game.
  await release();
  expect(await readDatabase(page)).toEqual(before);
  await button(page, "Anna loses 1").tap();
  await expect.poll(() => savedEvents(page)).toEqual([1]);
  await expect(notice(page)).toHaveCount(0);
});

/**
 * A two-player game on a page with a clock that the test can move, and another page
 * that keeps the database busy until `release`.
 */
async function startStuckGame(page: Page, context: BrowserContext) {
  await page.clock.install();
  await startGame(page, TWO);
  await expect.poll(() => savedEvents(page)).toEqual([0]);
  const gameId = (await readDatabase(page)).openGameId;
  const helper = await context.newPage();
  // A page of the same site without the app, which would take the game.
  await helper.route("**/blank", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Blank</p>" }),
  );
  await helper.goto("/blank");
  const release = await keepDatabaseBusy(helper);
  return { helper, release, gameId };
}

test("a save that gets no answer is reported, and goes away when it is saved", async ({
  page,
  context,
}) => {
  const { helper, release } = await startStuckGame(page, context);
  // From now on the time of the page moves only here. A tap every second does not
  // start the wait again.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  for (let second = 0; second < 6; second++) {
    await button(page, "Anna loses 1").tap();
    await page.clock.runFor(1000);
  }
  await expect(notice(page)).toHaveText(NOT_SAVED);
  await button(page, "Marco loses 1").tap();
  await expectLife(page, "Marco", 39);
  await expect(notice(page)).toHaveText(NOT_SAVED);

  await release();
  await expect(notice(page)).toHaveCount(0);
  await expect.poll(() => savedEvents(helper)).toEqual([2]);
  await page.reload();
  await expectLife(page, "Anna", 34);
  await expectLife(page, "Marco", 39);
});

test("'New game' without an answer says so, and closes only that game later", async ({
  page,
  context,
}) => {
  const {
    helper,
    release,
    gameId: first,
  } = await startStuckGame(page, context);
  await endWith(page, "Draw");
  await expectResult(page, DRAW, [
    [1, "Anna"],
    [1, "Marco"],
  ]);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await page.clock.runFor(5000);
  await expect(notice(page)).toHaveText(NOT_SAVED);
  // A reload would lose the result.
  await expect(notice(page).locator("..").getByRole("button")).toHaveCount(0);
  await lookAtPage(page);

  await chooseFirst(page);
  await button(page, "Start game").tap();
  await expectStarted(page, TWO);
  await lookAtPage(page);
  await button(page, "Anna loses 1").tap();
  await release();
  await expect
    .poll(async () => (await savedEvents(helper)).toSorted())
    .toEqual([1, 1]);
  const { records, openGameId } = await readDatabase(helper);
  expect(records.map(({ id }) => id)).toContain(first);
  expect(openGameId).not.toBe(first);
  await page.reload();
  await expectLife(page, "Anna", 39);
});

test("the message about a result stays after 'New game' until it is saved", async ({
  page,
  context,
}) => {
  const { helper, release } = await startStuckGame(page, context);
  await endWith(page, "Draw");
  await page.clock.runFor(5000);
  await expect(notice(page)).toHaveText(NOT_SAVED);
  await lookAtPage(page);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await expect(notice(page)).toHaveText(NOT_SAVED);
  await release();
  await expect(notice(page)).toHaveCount(0);
  await expect.poll(() => savedEvents(helper)).toEqual([1]);
});

test("leaving without an answer says so, and deletes only that game later", async ({
  page,
  context,
}) => {
  const { helper, release } = await startStuckGame(page, context);
  await button(page, "Anna loses 1").tap();
  await leaveGame(page);
  await page.clock.runFor(5000);
  await expect(notice(page)).toHaveText(/^The game could not be deleted/);
  await lookAtPage(page);

  await chooseFirst(page);
  await button(page, "Start game").tap();
  await expectStarted(page, TWO);
  await lookAtPage(page);
  await button(page, "Marco loses 1").tap();
  await release();
  await expect.poll(() => savedEvents(helper)).toEqual([1]);
  const { records, openGameId } = await readDatabase(helper);
  expect(openGameId).toBe(records[0].id);
  await page.reload();
  await expectLife(page, "Anna", 40);
  await expectLife(page, "Marco", 39);
});

test("the message about a slow deletion goes away when the game is deleted", async ({
  page,
  context,
}) => {
  const { helper, release } = await startStuckGame(page, context);
  await leaveGame(page);
  await page.clock.runFor(5000);
  await expect(notice(page)).toHaveText(/^The game could not be deleted/);
  await release();
  await expect(notice(page)).toHaveCount(0);
  await expect.poll(() => readDatabase(helper)).toEqual({ records: [] });
});

for (const kind of ["works", "is refused", "is missing"] as const) {
  test(`a game starts and is saved when keeping the data ${kind}`, async ({
    page,
  }) => {
    await page.addInitScript((kind) => {
      const calls: string[] = [];
      const persist = () => {
        calls.push("asked");
        return kind === "works" ? Promise.resolve(true) : Promise.reject();
      };
      Object.assign(window, { persistCalls: calls });
      Object.defineProperty(navigator, "storage", {
        value: kind === "is missing" ? undefined : { persist },
      });
    }, kind);
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    const calls = () =>
      page.evaluate(
        () => (window as unknown as { persistCalls: string[] }).persistCalls,
      );

    await page.goto("/");
    await expectNames(page, EMPTY);
    expect(await calls()).toEqual([]);
    await startGame(page, TWO);
    expect(await calls()).toEqual(kind === "is missing" ? [] : ["asked"]);
    await page.reload();
    await expectStarted(page, TWO);
    expect(errors).toEqual([]);
  });
}
