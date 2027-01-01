import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { chooseFile, copyStatus, LOADED_ONE, saveCopy } from "./copiesPage";
import {
  endWith,
  expectHistory,
  expectLife,
  expectNoQuestion,
  noteField,
  SIX,
  startGame,
  tapTimes,
  undoEnd,
} from "./gamePage";
import {
  concession,
  draw,
  expectAllFits,
  history,
  openDetails,
  openListWith,
  openPastGames,
  out,
  savedGame,
  title,
  win,
} from "./pastGamesPage";
import {
  holdBackAnswers,
  makeSavingFail,
  putRecords,
  readDatabase,
} from "./savedGames";
import {
  button,
  chooseFirst,
  expectNames,
  expectStarted,
  lookAtPage,
} from "./setupPage";

test.use({ timezoneId: "Europe/Rome" });

const TWO = ["Anna", "Marco"];
const DRAW = "The game ends in a draw";
const NOT_SAVED =
  "Saving did not work. Keep this page open, or the last changes are lost.";
const OPENED_ELSEWHERE =
  "This game was opened in another tab. Changes made here are not saved.";
const NOTE = "Line 1\n\n  <b>Line</b> 3 🐉 & é";

function notice(page: Page) {
  return page.getByRole("alert").getByRole("paragraph");
}

/** The section "Note" in the details of a past game. */
function savedNote(page: Page) {
  return page.locator("section").filter({
    has: page.getByRole("heading", { name: "Note", exact: true }),
  });
}

async function noteOf(page: Page, index = 0) {
  const { records } = await readDatabase(page);
  return (records[index] as { note?: unknown }).note;
}

async function endGame(page: Page) {
  await startGame(page, TWO);
  await endWith(page, "Draw");
  await expect(title(page)).toHaveText(DRAW);
  await lookAtPage(page);
}

async function newGame(page: Page) {
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);
}

test("a note is saved with every letter, and is in the details", async ({
  page,
  context,
}) => {
  await endGame(page);
  await expect(noteField(page)).toHaveValue("");
  await expect(noteField(page)).toHaveAttribute("maxlength", "500");
  // No letter may wait for the answer to the one before.
  await holdBackAnswers(page);
  await noteField(page).tap();
  await page.keyboard.type("Great game");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Rematch!");
  await page.close();

  const other = await context.newPage();
  await other.goto("/");
  await expect(title(other)).toHaveText(DRAW);
  await expect(noteField(other)).toHaveValue("Great game\nRematch!");
  await lookAtPage(other);
  await newGame(other);
  await openPastGames(other);
  await openDetails(other, "Draw", "Draw");
  const text = savedNote(other).getByRole("paragraph");
  await expect(text).toHaveText("Great game\nRematch!", { useInnerText: true });
  await expect(other.getByRole("textbox")).toHaveCount(0);
});

test("undo keeps the note, and the next game starts without one", async ({
  page,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 2);
  await endWith(page, "Marco won");
  await lookAtPage(page);
  await noteField(page).fill(NOTE);
  await undoEnd(page, "Marco wins the game");
  await expectNoQuestion(page);
  await expectLife(page, "Anna", 38);
  // The note is no change of the game, so the next undo is about the taps.
  await button(page, "Undo").tap();
  await expectLife(page, "Anna", 40);
  await page.reload();
  await expectLife(page, "Anna", 40);
  await expectHistory(page, []);

  await endWith(page, "Draw");
  await expect(noteField(page)).toHaveValue(NOTE);
  await lookAtPage(page);
  await newGame(page);
  await chooseFirst(page);
  await button(page, "Start game").tap();
  await expectStarted(page, TWO);
  await lookAtPage(page);
  await endWith(page, "Draw");
  await expect(noteField(page)).toHaveValue("");
  await expect
    .poll(async () => {
      const { records } = await readDatabase(page);
      return records.map((record) => "note" in record).toSorted();
    })
    .toEqual([false, true]);
});

test("a note that is emptied leaves nothing behind", async ({ page }) => {
  await endGame(page);
  await noteField(page).fill("x");
  await expect.poll(() => noteOf(page)).toBe("x");
  await noteField(page).fill("");
  await expect
    .poll(async () => "note" in (await readDatabase(page)).records[0])
    .toBe(false);
  await noteField(page).fill(" \n ");
  await newGame(page);
  await openPastGames(page);
  await openDetails(page, "Draw", "Draw");
  await expect(history(page)).toHaveCount(1);
  await expect(savedNote(page)).toHaveCount(0);
});

test("a note goes to another phone with a copy, as plain text", async ({
  page,
  browser,
}) => {
  await endGame(page);
  await noteField(page).fill(NOTE);
  await newGame(page);
  await openPastGames(page);
  await expect(
    page.getByText(/names of the players and your notes/),
  ).toBeVisible();
  const file = await saveCopy(page);
  expect(JSON.parse(file.text)).toMatchObject({ games: [{ note: NOTE }] });

  const context = await browser.newContext();
  const phone = await context.newPage();
  await openListWith(phone, []);
  await chooseFile(phone, file);
  await expect(copyStatus(phone)).toHaveText(LOADED_ONE);
  await openDetails(phone, "Draw", "Draw");
  const text = savedNote(phone).getByRole("paragraph");
  expect(await text.evaluate((element) => element.textContent)).toBe(NOTE);
  await expect(text).toHaveCSS("white-space-collapse", "preserve");
  await expect(phone.locator("b")).toHaveCount(0);
  expect(await noteOf(phone)).toBe(NOTE);
  await context.close();
});

test("a note that cannot be saved says so, in sight, until it is saved", async ({
  page,
}) => {
  await endGame(page);
  await makeSavingFail(page, true);
  await noteField(page).tap();
  await page.keyboard.type("a");
  await expect(notice(page)).toHaveText(NOT_SAVED);
  await expect(notice(page)).toBeInViewport({ ratio: 1 });
  await expect(noteField(page)).toBeFocused();
  await makeSavingFail(page, false);
  await page.keyboard.type("b");
  await expect(notice(page)).toHaveCount(0);
  await page.reload();
  await expect(noteField(page)).toHaveValue("ab");
});

test("a tab that lost the game cannot save a note", async ({
  page,
  context,
}) => {
  await endGame(page);
  await noteField(page).fill("first");
  const other = await context.newPage();
  await other.goto("/");
  await expect(noteField(other)).toHaveValue("first");
  await noteField(page).fill("from the older tab");
  await expect(notice(page)).toHaveText(OPENED_ELSEWHERE);
  expect(await noteOf(page)).toBe("first");
  await noteField(other).fill("from the newer tab");
  await expect.poll(() => noteOf(page)).toBe("from the newer tab");
  await expect(notice(other)).toHaveCount(0);
});

test("the field stops at 500, and every note that fits can be opened", async ({
  page,
}) => {
  await endGame(page);
  const { keyboard } = page;
  for (const [text, kept] of [
    ["x".repeat(499) + "yz", "x".repeat(499) + "y"],
    // An emoji counts as 2, and a line break as 1.
    ["🐉".repeat(251), "🐉".repeat(250)],
    ["\n".repeat(501), "\n".repeat(500)],
  ]) {
    await noteField(page).fill("");
    await noteField(page).focus();
    await keyboard.insertText(text);
    await expect(noteField(page)).toHaveValue(kept);
    // In the middle of a full note nothing is added, and the end is not lost.
    await keyboard.press("ArrowLeft");
    await keyboard.type("a");
    await expect(noteField(page)).toHaveValue(kept);
    await page.reload();
    await expect(noteField(page)).toHaveValue(kept);
    await lookAtPage(page);
  }
});

test("a game from before the notes opens as before, and a wrong note is damage", async ({
  page,
}) => {
  const old = savedGame("old", { daysAgo: 3, events: [draw] });
  await openListWith(page, [
    old,
    { ...savedGame("text", { daysAgo: 1, events: [draw] }), note: 5 },
    { ...savedGame("long", { daysAgo: 2 }), note: "x".repeat(501) },
  ]);
  await expect(
    page.getByRole("listitem").filter({ hasText: /cannot be opened/i }),
  ).toHaveCount(2);
  await openDetails(page, "Draw", "Draw");
  await expect(history(page)).toHaveText([DRAW]);
  await expect(savedNote(page)).toHaveCount(0);
  expect((await readDatabase(page)).records).toContainEqual(old);
});

test("6 players, two commanders, long names and the longest note fit", async ({
  page,
}) => {
  const options = {
    names: SIX.map((name) => name.padEnd(30, "W")),
    commandersOf: (name: string) => [
      name.replaceAll("W", "M"),
      `2${name.slice(1)}`,
    ],
  };
  const events = [concession(2), out(5), win(6)];
  const record = {
    ...savedGame("won", { ...options, events }),
    note: "W".repeat(500),
  };
  await page.goto("/");
  await expect(button(page, "Start game")).toBeVisible();
  await putRecords(page, [record]);
  // The app goes back to the result of this game.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const opening = indexedDB.open("komanda");
        opening.onsuccess = () => {
          const transaction = opening.result.transaction("app", "readwrite");
          transaction.objectStore("app").put("won", "open-game");
          transaction.oncomplete = () => {
            opening.result.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await expect(noteField(page)).toHaveValue(record.note);
  const sizes = [
    { width: 360, height: 640 },
    { width: 640, height: 360 },
  ];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await expectAllFits(page);
    // The whole text is on the page: the field itself does not scroll.
    const field = await noteField(page).evaluate((field) => {
      scrollTo(0, 100_000);
      const bar = document.querySelector(".panel-bottom")!;
      return {
        hidden: field.scrollHeight - field.clientHeight,
        room:
          bar.getBoundingClientRect().top -
          field.getBoundingClientRect().bottom,
      };
    });
    expect(field.hidden).toBeLessThanOrEqual(0);
    expect(field.room).toBeGreaterThanOrEqual(0);
  }
  await lookAtPage(page);
  await button(page, "New game").tap();
  await lookAtPage(page);
  await openPastGames(page);
  await openDetails(page, "won", `${options.names[5]} won`);
  for (const size of sizes) {
    await page.setViewportSize(size);
    await expectAllFits(page);
    await expect(savedNote(page)).toContainText(record.note);
  }
});

test("the keyboard only: write a note and start a new game", async ({
  page,
}) => {
  await endGame(page);
  const { keyboard } = page;
  await expect(title(page)).toBeFocused();
  await keyboard.press("Tab");
  await expect(noteField(page)).toBeFocused();
  await keyboard.type("One");
  await keyboard.press("Enter");
  await keyboard.type("Two");
  await expect(noteField(page)).toHaveValue("One\nTwo");
  await expect(noteField(page)).toBeInViewport({ ratio: 1 });
  for (let i = 0; i < 3; i++) await keyboard.press("Tab");
  await keyboard.press("Enter");
  await expectNames(page, TWO);
  expect(await noteOf(page)).toBe("One\nTwo");
});

test("the line that is being written stays above the buttons", async ({
  page,
}) => {
  await endGame(page);
  await noteField(page).tap();
  for (let line = 0; line < 25; line++) {
    await page.keyboard.type("line");
    await page.keyboard.press("Enter");
  }
  const room = await noteField(page).evaluate(
    (field) =>
      document.querySelector(".panel-bottom")!.getBoundingClientRect().top -
      field.getBoundingClientRect().bottom,
  );
  expect(room).toBeGreaterThanOrEqual(0);
});
