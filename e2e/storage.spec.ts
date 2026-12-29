import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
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
} from "./gamePage";
import {
  changeRecord,
  keepDatabaseBusy,
  makeSavingFail,
  readDatabase,
} from "./savedGames";
import {
  button,
  expectGoesFirst,
  expectNames,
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
const CHANGED_ELSEWHERE =
  "This game was changed in another tab. Changes made here are not saved.";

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

  // The very first change after opening the app is saved in another way.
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
  await expectGoesFirst(page, 1);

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

test("the same game in two tabs: the older one never overwrites the newer", async ({
  page,
  context,
}) => {
  await startGame(page, TWO);
  const other = await context.newPage();
  await other.goto("/");
  await expectStarted(other, TWO);

  // Only looking at the game in the other tab changes nothing.
  await button(page, "Anna loses 1").tap();
  await expect.poll(() => savedEvents(page)).toEqual([1]);
  await expect(notice(page)).toHaveCount(0);

  await button(other, "Marco gains 1").tap();
  await expect(notice(other)).toHaveText(CHANGED_ELSEWHERE);
  await button(other, "Marco gains 1").tap();
  await expectLife(other, "Marco", 42);
  await button(other, "Reload").tap();
  await expectLife(other, "Marco", 40);
  await expectHistory(other, ["Anna loses 1, now at 39"]);

  // Now the first tab is the older one, although it has saved this game before. It
  // must not delete the game either.
  await button(other, "Marco gains 1").tap();
  await expect.poll(() => savedEvents(page)).toEqual([2]);
  const { records } = await readDatabase(page);
  await tapTimes(page, "Anna loses 1", 2);
  await expect(notice(page)).toHaveText(CHANGED_ELSEWHERE);
  expect((await readDatabase(page)).records).toEqual(records);
  await leaveGame(page);
  await expect(notice(page)).toHaveText(/changed in another tab/);
  await lookAtPage(page);
  await button(page, "Reload").tap();
  await expectLife(page, "Marco", 41);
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
  await slow.touchscreen.tap(90, 200);
  await release();

  await expectStarted(slow, TWO);
  const seen = await slow.evaluate(() => [
    ...(window as unknown as { seenTitles: Set<string> }).seenTitles,
  ]);
  expect(seen).toEqual(["Game"]);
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
