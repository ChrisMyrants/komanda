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
  FOUR,
  inDialog,
  marks,
  middleOf,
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
  addPartner,
  button,
  commanderField,
  controlAt,
  expectGoesFirst,
  expectNames,
  expectStarted,
  lifeField,
  lookAtPage,
  nameField,
  secondCommanderField,
} from "./setupPage";

const TWO = ["Anna", "Marco"];
const THREE = [...TWO, "Sara"];
const DRAW = "The game ends in a draw";

/** The names on the buttons that end the game, in the panel. */
async function expectResultsOffered(page: Page, words: string[]) {
  await expect(dialog(page).getByRole("listitem")).toHaveText(words);
}

async function tapAt(page: Page, { x, y }: { x: number; y: number }) {
  await page.touchscreen.tap(x, y);
}

test("a full game with 4 players, from setup to the result", async ({
  page,
}) => {
  await startGame(page);
  // Luca loses all his life.
  await pressTimes(button(page, "Luca loses 1"), 40);
  await expectQuestion(page, "Luca", ["0 life"]);
  await answer(page, "Yes, out");
  await expectNoQuestion(page);

  await takeOut(page, "Anna", "concedes");
  await expectNoQuestion(page);

  // Sara takes 21 from Marco's commander, and he is the only one left.
  await openPanel(page, "Sara");
  await pressTimes(plusDamage(page, "Sara", "Marco"), 21);
  await closePanel(page);
  await expectQuestion(page, "Sara", [
    "21 damage from Commander of Marco (Marco)",
  ]);
  await answer(page, "Yes, out");
  await expectWinnerQuestion(page, "Marco");
  await answer(page, "Yes");

  await expect(
    page.getByRole("heading", { level: 1, name: "Marco wins the game" }),
  ).toBeFocused();
  await expectResult(page, "Marco wins the game", [
    [1, "Marco"],
    [2, "Sara", "Out"],
    [3, "Anna", "Conceded"],
    [4, "Luca", "Out"],
  ]);
});

test("after 'Keep playing' the winner is asked about only when someone else came back and went out", async ({
  page,
}) => {
  await startGame(page, TWO);
  await takeOut(page, "Anna", "concedes");
  await expectWinnerQuestion(page, "Marco");
  await expect(inDialog(page, "Keep playing")).toBeFocused();
  await answer(page, "Keep playing");
  await expectNoQuestion(page);

  // The game goes on, also at 0 life and after a panel.
  await pressTimes(button(page, "Marco loses 1"), 40);
  await expectWaiting(page, "Marco", "");
  await expectNoQuestion(page);
  await openPanel(page, "Marco");
  await closePanel(page);
  await expectNoQuestion(page);

  await button(page, "Undo").tap();
  await button(page, "Undo").tap();
  await expect(page.getByText("Undone: Anna concedes")).toBeVisible();
  await expectInGame(page, "Anna", true);
  await expectNoQuestion(page);
  await takeOut(page, "Anna");
  await expectWinnerQuestion(page, "Marco");
});

test("an early winner: the others who are still in share a place", async ({
  page,
}) => {
  await startGame(page);
  await takeOut(page, "Marco");
  await openEndGame(page);
  await expectResultsOffered(page, [
    "Anna won",
    "Sara won",
    "Luca won",
    "Draw",
  ]);
  await inDialog(page, "Sara won").tap();

  await expectResult(page, "Sara wins the game", [
    [1, "Sara"],
    [2, "Anna"],
    [2, "Luca"],
    [4, "Marco", "Out"],
  ]);
});

test("an early draw, where players who are out cannot win", async ({
  page,
}) => {
  await startGame(page);
  await takeOut(page, "Sara", "concedes");
  await takeOut(page, "Anna");
  await openEndGame(page);
  await expectResultsOffered(page, ["Marco won", "Luca won", "Draw"]);
  await inDialog(page, "Draw").tap();

  await expectResult(page, DRAW, [
    [1, "Marco"],
    [1, "Luca"],
    [3, "Anna", "Out"],
    [4, "Sara", "Conceded"],
  ]);
});

test.describe("a draw in the question", () => {
  test("is offered when both players left are at 0", async ({ page }) => {
    await startGame(page, THREE, 3);
    // Out, and not at a limit: that must not matter.
    await takeOut(page, "Sara");
    await pressTimes(button(page, "Anna loses 1"), 3);
    await pressTimes(button(page, "Marco loses 1"), 3);
    await expectQuestion(page, "Anna", ["0 life"]);
    await expect(inDialog(page, "Keep playing")).toBeFocused();
    await answer(page, "Draw");

    await expectResult(page, DRAW, [
      [1, "Anna"],
      [1, "Marco"],
      [3, "Sara", "Out"],
    ]);
  });

  test("is not offered when one of the two is not at a limit", async ({
    page,
  }) => {
    await startGame(page, TWO, 3);
    await pressTimes(button(page, "Anna loses 1"), 3);
    await pressTimes(button(page, "Marco loses 1"), 2);
    await expectQuestion(page, "Anna", ["0 life"]);
    await expect(dialog(page).getByRole("button")).toHaveText([
      "Keep playing",
      "Yes, out",
    ]);
  });

  test("a question that changes ignores a tap", async ({ page }) => {
    await startGame(page, TWO, 3);
    await pressTimes(button(page, "Anna loses 1"), 3);
    await page.waitForTimeout(900);
    await pressTimes(button(page, "Marco loses 1"), 3);
    await expect(dialog(page)).toHaveAccessibleName("Is Anna out?");
    const draw = inDialog(page, "Draw");
    await expect(draw).toHaveCount(0);

    // His taps are added while the question is open, and a draw is offered.
    await draw.waitFor();
    await tapAt(page, await middleOf(page, "Yes, out"));
    await expectQuestion(page, "Anna", ["0 life"]);
    await tapAt(page, await middleOf(page, "Yes, out"));
    await expectWinnerQuestion(page, "Marco");
  });

  test("a second question about the same player ignores a tap", async ({
    page,
  }) => {
    await startGame(page, THREE, 3);
    // Two reasons. The poison waits a little longer, so it is not in the first.
    await openPanel(page, "Anna");
    await pressTimes(inDialog(page, "Anna gets 1 poison"), 9);
    await closePanel(page);
    await pressTimes(button(page, "Anna loses 1"), 3);
    await expectQuestion(page, "Anna", ["0 life"]);
    await answer(page, "Keep playing");
    await expectNoQuestion(page);

    await openPanel(page, "Anna");
    await inDialog(page, "Anna gets 1 poison").tap();
    await inDialog(page, "Back to the game").tap();
    await expect(dialog(page)).toHaveAccessibleName("Is Anna out?");
    await tapAt(page, await middleOf(page, "Yes, out"));
    await expectQuestion(page, "Anna", ["0 life", "10 poison counters"]);
    await expectInGame(page, "Anna", true);
  });
});

test("leaving without a result: no goes on, yes goes back to the setup", async ({
  page,
}) => {
  await startGame(page, FOUR, 25);
  await tapTimes(page, "Anna loses 1", 2);
  await openEndGame(page);
  await inDialog(page, "Back to the game").tap();
  await expect(dialog(page)).toHaveCount(0);
  await expect(button(page, "End game")).toBeFocused();
  await lookAtPage(page);
  await expectHistory(page, ["Anna loses 2, now at 23"]);

  await openEndGame(page);
  await inDialog(page, "Leave without a result").tap();
  await expect(dialog(page)).toHaveAccessibleName("Leave this game?");
  await lookAtPage(page);
  await inDialog(page, "No, keep playing").tap();
  await expect(dialog(page)).toHaveCount(0);
  await expectLife(page, "Anna", 23);
  await lookAtPage(page);

  await openEndGame(page);
  await inDialog(page, "Leave without a result").tap();
  await lookAtPage(page);
  await inDialog(page, "Yes, leave").tap();
  await expectNames(page, FOUR);
  await expect(lifeField(page)).toHaveValue("25");
  await expect(
    page.getByRole("heading", { name: "New game", exact: true }),
  ).toBeFocused();
});

test.describe("undo from the result screen", () => {
  test("after a confirmed winner, and then a draw", async ({ page }) => {
    await startGame(page, TWO, 3);
    // The last player is at a limit too, but is not asked about.
    await pressTimes(button(page, "Marco loses 1"), 3);
    await pressTimes(button(page, "Anna loses 1"), 3);
    await expectQuestion(page, "Marco", ["0 life"]);
    await answer(page, "Yes, out");
    await expectWinnerQuestion(page, "Anna");
    await answer(page, "Yes");
    await expectResult(page, "Anna wins the game", [
      [1, "Anna"],
      [2, "Marco", "Out"],
    ]);

    await undoEnd(page, "Anna wins the game");
    await expect(
      page.getByRole("heading", { level: 1, name: "Game" }),
    ).toBeFocused();
    await expectNoQuestion(page);
    await expectLife(page, "Anna", 0);
    await expectInGame(page, "Anna", true);
    await expectInGame(page, "Marco", false);

    await endWith(page, "Draw");
    await expectResult(page, DRAW, [
      [1, "Anna"],
      [2, "Marco", "Out"],
    ]);
  });

  test("after an early winner, and then another one", async ({ page }) => {
    await startGame(page, THREE);
    await endWith(page, "Marco won");
    await expectResult(page, "Marco wins the game", [
      [1, "Marco"],
      [2, "Anna"],
      [2, "Sara"],
    ]);
    await undoEnd(page, "Marco wins the game");
    await expectNoQuestion(page);
    await tapTimes(page, "Anna loses 1", 1);
    await expectLife(page, "Anna", 39);

    // The last one left is still asked about.
    await takeOut(page, "Marco");
    await takeOut(page, "Anna");
    await expectWinnerQuestion(page, "Sara");
    await answer(page, "Yes");
    await expectResult(page, "Sara wins the game", [
      [1, "Sara"],
      [2, "Anna", "Out"],
      [3, "Marco", "Out"],
    ]);
  });

  test("after a draw, and then a winner", async ({ page }) => {
    await startGame(page, THREE);
    await endWith(page, "Draw");
    await expectResult(page, DRAW, [
      [1, "Anna"],
      [1, "Marco"],
      [1, "Sara"],
    ]);
    await undoEnd(page, DRAW);
    await expectNoQuestion(page);
    await endWith(page, "Anna won");
    await expectResult(page, "Anna wins the game", [
      [1, "Anna"],
      [2, "Marco"],
      [2, "Sara"],
    ]);
  });
});

test("the history of the result has the end and the taps that still waited", async ({
  page,
}) => {
  await startGame(page, TWO, 3);
  await tapTimes(page, "Marco gains 1", 2);
  // These bring Anna to a limit, and everything waits when the game ends. The
  // page does all of it at once, so that a slow computer is not too late.
  await page.evaluate(() => {
    const press = (selector: string) =>
      document.querySelector<HTMLElement>(selector)?.click();
    for (let i = 0; i < 3; i++) press('[aria-label="Anna loses 1"]');
  });
  await button(page, "End game").evaluate((end: HTMLElement) => end.click());
  await inDialog(page, "Marco won").evaluate((won: HTMLElement) => won.click());
  await expectResult(page, "Marco wins the game", [
    [1, "Marco"],
    [2, "Anna"],
  ]);
  await expectHistory(page, [
    "Marco wins the game",
    "Anna loses 3, now at 0",
    "Marco gains 2, now at 5",
  ]);
  await expect(button(page, "History")).toBeFocused();
});

test.describe("a new game", () => {
  test("asks first, and starts clean with the same players", async ({
    page,
  }) => {
    await startGame(page, THREE, 3);
    await button(page, "Sara gains 1").tap();
    await openPanel(page, "Marco");
    await inDialog(page, "Marco gets 1 poison").tap();
    await closePanel(page);
    await takeOut(page, "Sara");
    await pressTimes(button(page, "Anna loses 1"), 3);
    await expectQuestion(page, "Anna", ["0 life"]);
    // Put aside in this game, but not in the next one.
    await answer(page, "Keep playing");
    await expectNoQuestion(page);
    const rows: Parameters<typeof expectResult>[2] = [
      [1, "Marco"],
      [2, "Anna"],
      [3, "Sara", "Out"],
    ];
    await endWith(page, "Marco won");
    await expectResult(page, "Marco wins the game", rows);

    await button(page, "New game").tap();
    await expect(dialog(page)).toHaveAccessibleName("Start a new game?");
    await expect(inDialog(page, "No, go back")).toBeFocused();
    await lookAtPage(page);
    await inDialog(page, "No, go back").tap();
    await expectResult(page, "Marco wins the game", rows);

    await button(page, "New game").tap();
    await lookAtPage(page);
    await inDialog(page, "Yes, new game").tap();
    await expectNames(page, THREE);
    await expect(lifeField(page)).toHaveValue("3");
    await expectGoesFirst(page, 1);
    await lookAtPage(page);

    await button(page, "Start game").tap();
    await expectStarted(page, THREE, { life: 3 });
    await lookAtPage(page);
    for (const name of THREE) {
      await expectInGame(page, name, true);
      await expectMarks(page, name, 0, 0);
    }
    await expect(button(page, "Undo")).toBeDisabled();
    await expect(page.getByText(/^Undone:/)).toHaveCount(0);
    await expectHistory(page, []);
    await pressTimes(button(page, "Anna loses 1"), 3);
    await expectQuestion(page, "Anna", ["0 life"]);
  });
});

test("a second tap right after the end, after undo and after a question does nothing", async ({
  page,
}) => {
  await startGame(page, TWO);
  await takeOut(page, "Anna");
  await expectWinnerQuestion(page, "Marco");
  await answer(page, "Yes");
  const rows: Parameters<typeof expectResult>[2] = [
    [1, "Marco"],
    [2, "Anna", "Out"],
  ];
  await expectResult(page, "Marco wins the game", rows);
  // Where things are, so that the early taps below lose no time.
  const undo = await middleOf(page, "Undo");
  const newGame = await middleOf(page, "New game");

  /** Taps this spot now, where this button must be. Then checks the page. */
  async function tapTooEarly(spot: typeof undo, name: string) {
    expect(await controlAt(page, spot.x, spot.y)).toBe(name);
    await tapAt(page, spot);
  }

  // Undo: the life of Marco comes under the finger.
  await tapAt(page, undo);
  await tapTooEarly(undo, "Marco loses 1");
  await lookAtPage(page);
  await expectLife(page, "Marco", 40);

  // The end, from the panel.
  await openEndGame(page);
  await tapAt(page, await middleOf(page, "Marco won"));
  await tapTooEarly(newGame, "New game");
  await expectResult(page, "Marco wins the game", rows);
  await undoEnd(page, "Marco wins the game");

  // The question about the winner: when it appears, and the end after "Yes".
  await button(page, "Undo").tap();
  await openPanel(page, "Anna");
  await inDialog(page, "Anna is out").tap();
  await expect(dialog(page)).toHaveAccessibleName("Did Marco win?");
  const yes = await middleOf(page, "Yes");
  await tapTooEarly(yes, "Yes");
  await expectWinnerQuestion(page, "Marco");
  await tapAt(page, yes);
  await tapTooEarly(undo, "Undo");
  await expectResult(page, "Marco wins the game", rows);

  // The question about a new game: when it opens, and after "No".
  await tapAt(page, newGame);
  const yesNew = await middleOf(page, "Yes, new game");
  await tapTooEarly(yesNew, "Yes, new game");
  await lookAtPage(page);
  await expect(dialog(page)).toHaveAccessibleName("Start a new game?");
  await inDialog(page, "No, go back").tap();
  await tapTooEarly(undo, "Undo");
  await expectResult(page, "Marco wins the game", rows);

  // After the pause, the same spot works.
  await tapAt(page, undo);
  await expect(area(page, "Marco")).toBeVisible();
});

test("a second tap right after 'Keep playing' and 'Draw' does nothing", async ({
  page,
}) => {
  await startGame(page, TWO, 3);
  await endWith(page, "Draw");
  await expectResult(page, DRAW, [
    [1, "Anna"],
    [1, "Marco"],
  ]);
  const undo = await middleOf(page, "Undo");
  await undoEnd(page, DRAW);

  await pressTimes(button(page, "Anna loses 1"), 3);
  await pressTimes(button(page, "Marco loses 1"), 3);
  await expectQuestion(page, "Anna", ["0 life"]);
  await answer(page, "Draw");
  expect(await controlAt(page, undo.x, undo.y)).toBe("Undo");
  await tapAt(page, undo);
  await expectResult(page, DRAW, [
    [1, "Anna"],
    [1, "Marco"],
  ]);

  // Undo brings the question back, because nobody has answered it. "Yes, out"
  // leads to the question about the winner, and that one to the game.
  await button(page, "Undo").tap();
  await expectQuestion(page, "Anna", ["0 life"]);
  await answer(page, "Yes, out");
  await expect(dialog(page)).toHaveAccessibleName("Did Marco win?");
  await tapAt(page, await middleOf(page, "Yes"));
  await expectWinnerQuestion(page, "Marco");
  await answer(page, "Keep playing");
  expect(await controlAt(page, undo.x, undo.y)).toBe("Marco loses 1");
  await tapAt(page, undo);
  await expectNoQuestion(page);
  await expectLife(page, "Marco", 0);
});

test.describe("6 players with two commanders each and long names", () => {
  // The widest letters, without a space where the line could break.
  const names = SIX.map((name) => name.padEnd(30, "W"));

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    for (let i = 4; i < 6; i++) await button(page, "+ Add player").tap();
    for (const [index, name] of names.entries()) {
      const player = index + 1;
      await nameField(page, player).fill(name);
      await commanderField(page, player).fill(`${player}`.padEnd(30, "M"));
      await addPartner(page, player).tap();
      await secondCommanderField(page, player).fill(
        `${player}`.padEnd(30, "W"),
      );
    }
    await button(page, "Start game").tap();
    await expect(area(page, names[0])).toBeVisible();
    await lookAtPage(page);
  });

  /** Every button is large enough, and no text or button is cut off. */
  async function expectAllFits(page: Page, inside: string) {
    const problems = await page.locator(inside).evaluate((element) => {
      const parts = [...element.querySelectorAll("*")].filter(
        (part) => !part.matches(".only-for-screen-readers"),
      );
      return parts.flatMap((part) => {
        const { left, right, width, height } = part.getBoundingClientRect();
        const isCut =
          left < 0 ||
          right > innerWidth ||
          part.scrollWidth > part.clientWidth + 1;
        const isSmall = part.matches("button") && (width < 44 || height < 44);
        // Text inside a line, such as <span>, has no width of its own.
        const isInline = getComputedStyle(part).display === "inline";
        return (isCut && !isInline) || isSmall
          ? [`${part.tagName} ${part.className}: ${part.textContent}`]
          : [];
      });
    });
    expect(problems).toEqual([]);
    const { width, screen } = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      screen: innerWidth,
    }));
    expect(width).toBe(screen);
  }

  /** The part at the bottom stays, with a sign above it while there is more. */
  async function expectBottomInSight(page: Page, inside: string) {
    const bottom = page.locator(inside).locator(".panel-bottom");
    const box = await bottom.boundingBox();
    if (!box) throw new Error("The bottom is missing");
    expect(box.y + box.height).toBe(page.viewportSize()?.height);
    const fade = await bottom.evaluate((element) => {
      const { height, backgroundImage } = getComputedStyle(element, "::before");
      return { height, backgroundImage };
    });
    expect(parseFloat(fade.height)).toBeGreaterThanOrEqual(40);
    expect(fade.backgroundImage).toContain("linear-gradient");
  }

  test("fit in the panel that ends the game", async ({ page }) => {
    await openEndGame(page);
    await expectAllFits(page, "dialog");
    await expectBottomInSight(page, "dialog");
    await expect(dialog(page).getByRole("button")).toHaveCount(6 + 3);

    // The last button can be scrolled to, above the part that stays.
    const leave = inDialog(page, "Leave without a result");
    await dialog(page).evaluate((panel) => {
      panel.scrollTop = panel.scrollHeight;
    });
    const leaveBox = await leave.boundingBox();
    const bottomBox = await dialog(page).locator(".panel-bottom").boundingBox();
    if (!leaveBox || !bottomBox) throw new Error("A part is missing");
    expect(leaveBox.y + leaveBox.height).toBeLessThanOrEqual(bottomBox.y);
  });

  test("fit on the result screen", async ({ page }) => {
    await takeOut(page, names[1], "concedes");
    await takeOut(page, names[4]);
    await endWith(page, `${names[5]} won`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `${names[5]} wins the game`,
    );
    await lookAtPage(page);
    await expect(page.getByRole("listitem")).toHaveCount(6);
    for (const viewport of [
      { width: 360, height: 640 },
      { width: 640, height: 360 },
    ]) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectAllFits(page, "main");
      await expectBottomInSight(page, "main");

      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const last = await page.getByRole("listitem").last().boundingBox();
      const bottom = await page.locator(".panel-bottom").boundingBox();
      if (!last || !bottom) throw new Error("A part is missing");
      expect(last.y + last.height).toBeLessThanOrEqual(bottom.y);
    }
  });
});

test("the keyboard only: end a game, undo, and start a new one", async ({
  page,
}) => {
  await startGame(page, TWO);
  const { keyboard } = page;
  const heading = page.getByRole("heading", { level: 1 });

  await button(page, "End game").focus();
  await keyboard.press("Enter");
  // Not on a button: a second Enter would end the game.
  await expect(dialog(page).getByRole("heading")).toBeFocused();
  await keyboard.press("Enter");
  await keyboard.press("Tab");
  await expect(inDialog(page, "Anna won")).toBeFocused();
  await keyboard.press("Tab");
  await keyboard.press("Enter");
  await expect(heading).toHaveText("Marco wins the game");
  await expect(heading).toBeFocused();

  await keyboard.press("Tab");
  await expect(button(page, "Undo")).toBeFocused();
  await keyboard.press("Enter");
  await expect(page.getByText("Undone: Marco wins the game")).toBeVisible();
  await expect(heading).toHaveText("Game");
  await expect(heading).toBeFocused();

  // Out, and the question about the last player.
  for (let i = 0; i < 3; i++) await keyboard.press("Tab");
  await expect(marks(page, "Anna")).toBeFocused();
  await keyboard.press("Enter");
  await inDialog(page, "Anna is out").focus();
  await keyboard.press("Enter");
  await expect(dialog(page)).toHaveAccessibleName("Did Marco win?");
  await expect(inDialog(page, "Keep playing")).toBeFocused();
  await keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(button(page, "Undo")).toBeFocused();
  await keyboard.press("Enter");
  await expectInGame(page, "Anna", true);
  await marks(page, "Anna").press("Enter");
  await inDialog(page, "Anna is out").press("Enter");
  await keyboard.press("Tab");
  await expect(inDialog(page, "Yes")).toBeFocused();
  await keyboard.press("Enter");
  await expect(heading).toHaveText("Marco wins the game");

  for (let i = 0; i < 3; i++) await keyboard.press("Tab");
  await expect(button(page, "New game")).toBeFocused();
  await keyboard.press("Enter");
  await expect(inDialog(page, "No, go back")).toBeFocused();
  await keyboard.press("Escape");
  await expect(button(page, "New game")).toBeFocused();
  await keyboard.press("Enter");
  await keyboard.press("Tab");
  await keyboard.press("Enter");
  await expectNames(page, TWO);
  await expect(
    page.getByRole("heading", { name: "New game", exact: true }),
  ).toBeFocused();
  await button(page, "Start game").press("Enter");
  await expectStarted(page, TWO);
});
