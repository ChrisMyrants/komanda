import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { endWith } from "./gamePage";
import {
  addPartner,
  button,
  chooseFirst,
  commanderField,
  controlAt,
  expectGoesFirst,
  expectNames,
  expectNobodyGoesFirst,
  expectStarted,
  fillNames,
  fillPlayers,
  leaveGame,
  lifeField,
  lookAtPage,
  nameField,
  removeFilledPlayer,
  removePartner,
  secondCommanderField,
} from "./setupPage";

const FOUR = ["Anna", "Marco", "Sara", "Luca"];
const SIX = [...FOUR, "Giulia", "Paolo"];

const EMPTY_NAME = "Enter a name for this player.";
const SAME_NAME = "Another player has the same name.";
const EMPTY_COMMANDER = "Enter the name of the commander.";
const NO_FIRST_PLAYER =
  'Choose who goes first, on the card of a player or with "Random first".';
const WRONG_LIFE = "Enter a whole number, 1 or more.";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

async function addPlayers(page: Page, count: number) {
  for (let i = 0; i < count; i++) await button(page, "+ Add player").tap();
}

/** Checks that the field shows this message, and that it is linked to it. */
async function expectProblem(field: Locator, message: string) {
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(field).toHaveAccessibleDescription(message);
}

/** It belongs to no field, so it is found by its words. */
function firstPlayerMessage(page: Page) {
  return page.getByText(NO_FIRST_PLAYER, { exact: true });
}

/** Checks that the message is on the screen, and not only on the page. */
async function expectFirstPlayerMessage(page: Page) {
  await expect(firstPlayerMessage(page)).toBeInViewport({ ratio: 1 });
}

async function expectNoProblem(field: Locator) {
  await expect(field).toHaveAttribute("aria-invalid", "false");
  await expect(field).toHaveAccessibleDescription("");
}

/**
 * Scrolls until "Start game" is just above the bottom of the screen, and returns its
 * middle. The tests need this exact place, because of what lands there afterwards.
 */
async function scrollToStart(page: Page) {
  await button(page, "Start game").evaluate((start) =>
    window.scrollBy(0, start.getBoundingClientRect().bottom + 14 - innerHeight),
  );
  const box = await button(page, "Start game").boundingBox();
  if (!box) throw new Error("'Start game' is not on the page");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("starts with four empty players, 40 life and nobody chosen", async ({
  page,
}) => {
  await expectNames(page, ["", "", "", ""]);
  await expect(lifeField(page)).toHaveValue("40");
  await expectNobodyGoesFirst(page);
  await expect(page.locator(".error")).toHaveCount(0);
});

test("a game with four players, from an empty form to the game screen", async ({
  page,
}) => {
  await fillNames(page, FOUR);
  await button(page, "Player 3 goes first").tap();
  await button(page, "Start game").tap();

  await expectStarted(page, FOUR, { first: "Sara" });
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("works with the keyboard only", async ({ page }) => {
  await button(page, "Lower starting life").focus();
  await page.keyboard.press("Enter");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");

  // From one field to the next, past the buttons that stand between them.
  for (const name of FOUR) {
    await page.keyboard.type(name);
    await page.keyboard.press("Tab");
    if (name === "Anna") await page.keyboard.press("Enter");
    for (let i = 0; i < 2; i++) await page.keyboard.press("Tab");
    await page.keyboard.type(`Commander of ${name}`);
    for (let i = 0; i < 2; i++) await page.keyboard.press("Tab");
  }
  // Focus is on "+ Add player". "Random first" stands before "Start game".
  await expect(button(page, "+ Add player")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");

  await expectStarted(page, FOUR, { life: 39 });
});

test("names stop at 30 characters", async ({ page }) => {
  await addPartner(page, 1).tap();
  for (const field of [
    nameField(page, 1),
    commanderField(page, 1),
    secondCommanderField(page, 1),
  ]) {
    await field.pressSequentially("x".repeat(31));
    await expect(field).toHaveValue("x".repeat(30));
  }
});

test.describe("number of players", () => {
  test("goes down to 2, and a game with 2 starts", async ({ page }) => {
    await fillPlayers(page, FOUR);
    await removeFilledPlayer(page, 4);
    await removeFilledPlayer(page, 1);

    await expectNames(page, ["Marco", "Sara"]);
    await expect(button(page, "Remove player 1")).toBeDisabled();
    await expect(button(page, "Remove player 2")).toBeDisabled();

    // Anna, who was chosen, is gone.
    await chooseFirst(page);
    await button(page, "Start game").tap();
    await expectStarted(page, ["Marco", "Sara"]);
  });

  test("goes up to 6, and a game with 6 starts", async ({ page }) => {
    await expect(button(page, "+ Add player")).toBeEnabled();
    await addPlayers(page, 2);
    await expect(button(page, "+ Add player")).toBeDisabled();

    await fillPlayers(page, SIX);
    await button(page, "Start game").tap();
    await expectStarted(page, SIX);
  });

  test("what was typed stays with its player when one in the middle leaves", async ({
    page,
  }) => {
    await addPlayers(page, 2);
    await fillPlayers(page, SIX);
    await addPartner(page, 4).tap();
    await secondCommanderField(page, 4).fill("Partner of Luca");

    await removeFilledPlayer(page, 3);

    await expectNames(page, ["Anna", "Marco", "Luca", "Giulia", "Paolo"]);
    await expect(secondCommanderField(page, 3)).toHaveValue("Partner of Luca");
    await expect(page.getByLabel(/^Second commander/)).toHaveCount(1);

    await addPlayers(page, 1);
    await expectNames(page, ["Anna", "Marco", "Luca", "Giulia", "Paolo", ""]);
  });
});

test.describe("removing a player", () => {
  function question(page: Page, name: string) {
    return page.getByRole("dialog", { name, exact: true });
  }

  test("asks nothing when nothing is typed for them", async ({ page }) => {
    await nameField(page, 1).fill("Anna");
    await nameField(page, 2).fill("   ");
    await button(page, "Remove player 2").tap();

    await expect(page.getByLabel(/^Name of player/)).toHaveCount(3);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(nameField(page, 1)).toHaveValue("Anna");
    await expect(button(page, "+ Add player")).toBeFocused();
  });

  test("asks with the name when only a name is typed", async ({ page }) => {
    await nameField(page, 2).fill("Marco");
    await nameField(page, 3).fill("Sara");
    await button(page, "Remove player 2").tap();
    await expect(question(page, "Remove Marco?")).toBeVisible();
    await expect(button(page, "No, keep")).toBeFocused();

    await lookAtPage(page);
    await button(page, "No, keep").tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByLabel(/^Name of player/)).toHaveCount(4);
    await expect(nameField(page, 2)).toHaveValue("Marco");
    await expect(button(page, "Remove player 2")).toBeFocused();

    await lookAtPage(page);
    await removeFilledPlayer(page, 2);
    await expect(page.getByLabel(/^Name of player/)).toHaveCount(3);
    await expect(nameField(page, 2)).toHaveValue("Sara");
    await expect(button(page, "+ Add player")).toBeFocused();
  });

  test("asks with the number when only a commander is typed", async ({
    page,
  }) => {
    await commanderField(page, 3).fill("Commander");
    await button(page, "Remove player 3").tap();
    await expect(question(page, "Remove player 3?")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(commanderField(page, 3)).toHaveValue("Commander");
    await expect(button(page, "Remove player 3")).toBeFocused();

    await lookAtPage(page);
    await removeFilledPlayer(page, 3);
    await expect(page.getByLabel(/^Name of player/)).toHaveCount(3);
    await expect(commanderField(page, 3)).toHaveValue("");
  });

  test("asks when only the second commander is typed", async ({ page }) => {
    await addPartner(page, 4).tap();
    await secondCommanderField(page, 4).fill("Partner");
    await button(page, "Remove player 4").tap();
    await expect(question(page, "Remove player 4?")).toBeVisible();
  });
});

test("a second commander can be added, removed and used", async ({ page }) => {
  await fillPlayers(page, FOUR);
  await addPartner(page, 2).tap();
  await secondCommanderField(page, 2).fill("Partner of Marco");
  await expect(commanderField(page, 2)).toHaveValue("Commander of Marco");

  await removePartner(page, 2).tap();
  await expect(secondCommanderField(page, 2)).toHaveCount(0);
  await expect(commanderField(page, 2)).toHaveValue("Commander of Marco");

  // Added again it is empty, and it counts: the game does not start without it.
  await addPartner(page, 2).tap();
  await expect(secondCommanderField(page, 2)).toHaveValue("");
  await button(page, "Start game").tap();
  await expectProblem(secondCommanderField(page, 2), EMPTY_COMMANDER);
  await expectNoProblem(commanderField(page, 2));

  await secondCommanderField(page, 2).fill("Partner of Marco");
  await lookAtPage(page);
  await button(page, "Start game").tap();
  await expectStarted(page, FOUR);
});

test.describe("first player", () => {
  test("is chosen by hand", async ({ page }) => {
    await button(page, "Player 4 goes first").tap();
    await expectGoesFirst(page, 4);
    await button(page, "Player 2 goes first").tap();
    await expectGoesFirst(page, 2);
  });

  test("is chosen at random, among all the players", async ({ page }) => {
    // Each value stands for one of the four equal parts of the range.
    for (const [value, player] of [
      [0.9999, 4],
      [0.5, 3],
      [0.49, 2],
      [0, 1],
    ]) {
      await page.evaluate((value) => {
        Math.random = () => value;
      }, value);
      await button(page, "Random first").tap();
      await expectGoesFirst(page, player);
    }
  });

  test("is nobody after the first player is removed", async ({ page }) => {
    await fillNames(page, FOUR);
    await button(page, "Player 3 goes first").tap();
    await removeFilledPlayer(page, 3);
    await expectNobodyGoesFirst(page);

    await button(page, "Player 1 goes first").tap();
    await expectGoesFirst(page, 1);
    await removeFilledPlayer(page, 1);
    await expectNobodyGoesFirst(page);
    await button(page, "Start game").tap();
    await expectFirstPlayerMessage(page);
    await expect(page.getByRole("region")).toHaveCount(0);

    await lookAtPage(page);
    await button(page, "Player 1 goes first").tap();
    await button(page, "Start game").tap();
    await expectStarted(page, ["Marco", "Luca"]);
  });

  test("stays the same person after another player is removed", async ({
    page,
  }) => {
    await button(page, "Player 3 goes first").tap();
    await button(page, "Remove player 1").tap();
    await expectGoesFirst(page, 2);
  });

  test("must be chosen, and the message goes away after that", async ({
    page,
  }) => {
    await fillNames(page, FOUR);
    await expect(firstPlayerMessage(page)).toHaveCount(0);

    // Also a second time, when the message is already there.
    for (let i = 0; i < 2; i++) {
      await button(page, "Start game").tap();
      await expectFirstPlayerMessage(page);
      await expect(firstPlayerMessage(page)).toBeFocused();
      await expect(page.locator(".error")).toHaveCount(1);
      await expectNobodyGoesFirst(page);
      await expectNames(page, FOUR);
      await lookAtPage(page);
    }

    await button(page, "Random first").tap();
    await expect(page.getByRole("button", { pressed: true })).toHaveCount(1);
    await expect(firstPlayerMessage(page)).toHaveCount(0);
    await button(page, "Player 2 goes first").tap();
    await expectGoesFirst(page, 2);
    await button(page, "Start game").tap();
    await expectStarted(page, FOUR, { first: "Marco" });
  });

  test("is not chosen by pressing Enter twice on 'Start game'", async ({
    page,
  }) => {
    await fillNames(page, FOUR);
    await button(page, "Start game").press("Enter");
    await page.keyboard.press("Enter");
    await expect(firstPlayerMessage(page)).toBeFocused();
    await expectNobodyGoesFirst(page);

    // The way back to the choice is one step.
    await page.keyboard.press("Shift+Tab");
    await expect(button(page, "Random first")).toBeFocused();
  });
});

test.describe("the message that nobody is chosen stands still", () => {
  /** Where everything that can be tapped is on the page, and how high the page is. */
  function layout(page: Page) {
    return page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      controls: [...document.querySelectorAll("button, input, a")].map(
        (control) => {
          const { left, top, width, height } = control.getBoundingClientRect();
          return [left, top + scrollY, width, height].map(Math.round);
        },
      ),
    }));
  }

  /** Larger text, as people can set it on their phone. */
  async function enlargeText(page: Page, scale: number) {
    await page.evaluate((scale) => {
      // All sizes are read before the first one changes, because they are inherited.
      const texts = [...document.querySelectorAll<HTMLElement>("main *")];
      const fontSizes = texts.map((text) =>
        parseFloat(getComputedStyle(text).fontSize),
      );
      texts.forEach((text, index) => {
        text.style.fontSize = `${fontSizes[index] * scale}px`;
      });
    }, scale);
  }

  test("a double tap on 'Random first' at the end of the page changes nothing else", async ({
    page,
  }) => {
    await fillNames(page, FOUR);
    await button(page, "Start game").tap();
    await expectFirstPlayerMessage(page);
    await lookAtPage(page);

    await page.evaluate(() =>
      scrollTo(0, document.documentElement.scrollHeight),
    );
    const box = await button(page, "Random first").boundingBox();
    if (!box) throw new Error("'Random first' is not on the page");
    const x = box.x + box.width - 20;
    const y = box.y + box.height / 2;
    expect(await controlAt(page, x, y)).toBe("Random first");

    await page.touchscreen.tap(x, y);
    await expect(firstPlayerMessage(page)).toHaveCount(0);
    await page.touchscreen.tap(x, y);

    expect(await controlAt(page, x, y)).toBe("Random first");
    await expect(button(page, "Random first")).toBeFocused();
    await expect(page.getByLabel(/^Second commander/)).toHaveCount(0);
    await expect(page.getByRole("button", { pressed: true })).toHaveCount(1);
    await expectNames(page, FOUR);
  });

  for (const count of [2, 3, 4, 5, 6]) {
    test(`nothing moves when it comes or goes, with ${count} players`, async ({
      page,
    }) => {
      for (const choice of [
        "Random first",
        "Player 1 goes first",
        `Player ${count} goes first`,
      ]) {
        await page.reload();
        await expect(button(page, "Start game")).toBeVisible();
        for (let i = 4; i > count; i--) {
          await button(page, `Remove player ${i}`).tap();
        }
        await addPlayers(page, Math.max(0, count - 4));
        await fillNames(page, SIX.slice(0, count));
        const before = await layout(page);

        await button(page, "Start game").press("Enter");
        await expectFirstPlayerMessage(page);
        expect(await layout(page)).toEqual(before);

        // As far down as the page goes with this button on the screen: there a page
        // that gets shorter has to scroll.
        await button(page, choice).evaluate((element) => {
          element.scrollIntoView({ block: "start" });
          element.focus({ preventScroll: true });
        });
        const scrolled = await page.evaluate(() => scrollY);
        await page.keyboard.press("Enter");
        await expect(firstPlayerMessage(page)).toHaveCount(0);
        expect(await layout(page)).toEqual(before);
        expect(await page.evaluate(() => scrollY)).toBe(scrolled);
      }
    });
  }

  for (const { width, scale } of [
    { width: 320, scale: 1 },
    { width: 360, scale: 1.5 },
    { width: 320, scale: 1.5 },
  ]) {
    test(`nothing moves at ${width} px with text at ${scale * 100}%`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 640 });
      await fillNames(page, FOUR);
      await enlargeText(page, scale);
      const before = await layout(page);

      await button(page, "Start game").press("Enter");
      await expectFirstPlayerMessage(page);
      expect(await layout(page)).toEqual(before);
      // All its words are inside its box.
      expect(
        await firstPlayerMessage(page).evaluate(
          (message) =>
            message.scrollHeight <= message.clientHeight &&
            message.scrollWidth <= message.clientWidth,
        ),
      ).toBe(true);

      await button(page, "Random first").press("Enter");
      await expect(firstPlayerMessage(page)).toHaveCount(0);
      expect(await layout(page)).toEqual(before);
    });
  }

  test("'Start game' stays in view, at the bottom and at the top edge", async ({
    page,
  }) => {
    await fillNames(page, FOUR);
    const { x, y } = await scrollToStart(page);
    await page.touchscreen.tap(x, y);
    await expectFirstPlayerMessage(page);
    await expect(button(page, "Start game")).toBeInViewport({ ratio: 1 });
    expect(await controlAt(page, x, y)).toBe("Start game");
    await lookAtPage(page);

    // Lower the screen, so that the page can scroll until the message is above it.
    await page.setViewportSize({ width: 360, height: 220 });
    await button(page, "Start game").evaluate((start) =>
      start.scrollIntoView({ block: "start" }),
    );
    await expect(firstPlayerMessage(page)).not.toBeInViewport();
    await button(page, "Start game").tap();
    await expectFirstPlayerMessage(page);
    await expect(button(page, "Start game")).toBeInViewport({ ratio: 1 });
  });
});

test.describe("problems", () => {
  test("an untouched form shows a message for every name", async ({ page }) => {
    await button(page, "Start game").tap();

    for (const player of [1, 2, 3, 4]) {
      await expectProblem(nameField(page, player), EMPTY_NAME);
      await expectProblem(commanderField(page, player), EMPTY_COMMANDER);
    }
    await expect(firstPlayerMessage(page)).toHaveText(NO_FIRST_PLAYER);
    await expect(page.locator(".error")).toHaveCount(9);
    await expect(nameField(page, 1)).toBeFocused();
    await expect(button(page, "Start game")).toBeVisible();

    // A choice takes away its own message only, and the page does not jump again.
    await lookAtPage(page);
    await button(page, "Player 4 goes first").tap();
    await expect(firstPlayerMessage(page)).toHaveCount(0);
    await expect(page.locator(".error")).toHaveCount(8);
    await expect(button(page, "Player 4 goes first")).toBeFocused();
  });

  test("show together, and each goes away once it is fixed", async ({
    page,
  }) => {
    await fillPlayers(page, ["Anna", "Marco", " anna ", "\u200b"]);
    await commanderField(page, 2).fill("");
    await lifeField(page).fill("0");
    await button(page, "Start game").tap();

    await expectProblem(lifeField(page), WRONG_LIFE);
    await expectProblem(nameField(page, 1), SAME_NAME);
    await expectProblem(nameField(page, 3), SAME_NAME);
    await expectProblem(nameField(page, 4), EMPTY_NAME);
    await expectProblem(commanderField(page, 2), EMPTY_COMMANDER);
    await expect(page.locator(".error")).toHaveCount(5);
    await expect(lifeField(page)).toBeFocused();

    // Nothing typed is lost.
    await expect(nameField(page, 3)).toHaveValue(" anna ");
    await expect(commanderField(page, 1)).toHaveValue("Commander of Anna");

    await lifeField(page).fill("40");
    await nameField(page, 3).fill("Sara");
    await lookAtPage(page);
    await button(page, "Start game").tap();
    await expectNoProblem(lifeField(page));
    await expectNoProblem(nameField(page, 1));
    await expectNoProblem(nameField(page, 3));
    await expect(page.locator(".error")).toHaveCount(2);
    await expect(commanderField(page, 2)).toBeFocused();

    await commanderField(page, 2).fill("Commander");
    await nameField(page, 4).fill("Luca");
    await lookAtPage(page);
    await button(page, "Start game").tap();
    await expectStarted(page, FOUR);
  });
});

test.describe("starting life", () => {
  test("is changed with the buttons", async ({ page }) => {
    await fillPlayers(page, FOUR);
    await button(page, "Raise starting life").tap();
    await expect(lifeField(page)).toHaveValue("41");
    for (let i = 0; i < 3; i++) await button(page, "Lower starting life").tap();
    await expect(lifeField(page)).toHaveValue("38");

    await button(page, "Start game").tap();
    await expectStarted(page, FOUR, { life: 38 });
  });

  test("is changed by typing", async ({ page }) => {
    await fillPlayers(page, FOUR);
    await lifeField(page).fill("30");
    await button(page, "Start game").tap();
    await expectStarted(page, FOUR, { life: 30 });
  });

  test("six digits fit in the field, also in a wide font", async ({ page }) => {
    // With the error, because its thicker border takes some of the room.
    await lifeField(page).fill("0");
    await button(page, "Start game").tap();
    await expectProblem(lifeField(page), WRONG_LIFE);
    await lifeField(page).fill("888888");

    // The system font is different on each device. Larger digits stand in for a
    // wide font, so that the test does not depend on the fonts installed here.
    for (const fontSize of ["", "26px"]) {
      const { text, field, content } = await lifeField(page).evaluate(
        (input, fontSize) => {
          input.style.fontSize = fontSize;
          return {
            text: input.scrollWidth,
            field: input.clientWidth,
            content: document.documentElement.scrollWidth,
          };
        },
        fontSize,
      );
      expect(text).toBeLessThanOrEqual(field);
      expect(content).toBeLessThanOrEqual(360);
    }
  });

  test("a wrong value starts nothing and stays in the field", async ({
    page,
  }) => {
    await fillPlayers(page, FOUR);
    for (const value of ["", "0", "-5", "20.5", "forty"]) {
      await lifeField(page).fill(value);
      await button(page, "Start game").tap();
      await expectProblem(lifeField(page), WRONG_LIFE);
      await expect(lifeField(page)).toBeFocused();
      await expect(lifeField(page)).toHaveValue(value);
      await lookAtPage(page);
    }
  });
});

test("leaving the game keeps everything but who goes first", async ({
  page,
}) => {
  await addPlayers(page, 1);
  const names = [...FOUR, "Giulia"];
  await fillPlayers(page, names);
  await addPartner(page, 5).tap();
  await secondCommanderField(page, 5).fill("Partner of Giulia");
  await button(page, "Player 2 goes first").tap();
  await lifeField(page).fill("25");

  await button(page, "Start game").tap();
  await expectStarted(page, names, { life: 25, first: "Marco" });
  await lookAtPage(page);
  await leaveGame(page);

  await expectNames(page, names);
  await expect(secondCommanderField(page, 5)).toHaveValue("Partner of Giulia");
  await expectNobodyGoesFirst(page);
  await expect(lifeField(page)).toHaveValue("25");

  await lookAtPage(page);
  await button(page, "Start game").tap();
  await expectFirstPlayerMessage(page);
  await lookAtPage(page);
  await button(page, "Player 2 goes first").tap();
  await button(page, "Start game").tap();
  await expectStarted(page, names, { life: 25, first: "Marco" });
});

test.describe("a repeated tap on 'Start game'", () => {
  test.beforeEach(async ({ page }) => {
    await addPlayers(page, 2);
    await fillPlayers(page, SIX);
  });

  test("does not remove the player that lands under the finger", async ({
    page,
  }) => {
    await commanderField(page, 2).fill("");
    const { y } = await scrollToStart(page);
    const x = 325;
    expect(await controlAt(page, x, y)).toBe("Start game");

    await page.touchscreen.tap(x, y);
    await expect
      .poll(() => controlAt(page, x, y), { intervals: [10] })
      .toMatch(/^Remove player/);
    await page.touchscreen.tap(x, y);

    await expectProblem(commanderField(page, 2), EMPTY_COMMANDER);
    await expect(commanderField(page, 2)).toBeFocused();
    await expect(page.getByLabel(/^Name of player/)).toHaveCount(6);
    for (const [index, name] of SIX.entries()) {
      await expect(nameField(page, index + 1)).toHaveValue(name);
      await expect(commanderField(page, index + 1)).toHaveValue(
        index === 1 ? "" : `Commander of ${name}`,
      );
    }
    await expectGoesFirst(page, 1);

    // The same spot works again after the pause.
    await lookAtPage(page);
    expect(await controlAt(page, x, y)).toMatch(/^Remove player/);
    await page.touchscreen.tap(x, y);
    await expect(page.getByRole("dialog")).toBeVisible();
    await lookAtPage(page);
    await button(page, "Yes, remove").tap();
    await expect(page.getByLabel(/^Name of player/)).toHaveCount(5);
  });

  test("keeps the focus when it lands on a disabled button", async ({
    page,
  }) => {
    // Three messages, which push "+ Add player" down to where "Start game" was.
    await nameField(page, 6).fill("");
    await commanderField(page, 6).fill("");
    await addPartner(page, 6).tap();
    const { y } = await scrollToStart(page);
    const x = 95;
    expect(await controlAt(page, x, y)).toBe("Start game");

    await page.touchscreen.tap(x, y);
    await expect
      .poll(() => controlAt(page, x, y), { intervals: [10] })
      .toBe("+ Add player");
    await expect(button(page, "+ Add player")).toBeDisabled();
    await page.touchscreen.tap(x, y);

    await lookAtPage(page);
    await expect(nameField(page, 6)).toBeFocused();
  });

  test("does not change life in the started game", async ({ page }) => {
    const { y } = await scrollToStart(page);
    const x = 95;
    expect(await controlAt(page, x, y)).toBe("Start game");

    await page.touchscreen.tap(x, y);
    await expect
      .poll(() => controlAt(page, x, y), { intervals: [10] })
      .toBe("Giulia gains 1");
    await page.touchscreen.tap(x, y);

    // Long enough for a change to show, and for the pause to end.
    await lookAtPage(page);
    await expectStarted(page, SIX);

    // The same spot works again after the pause.
    await page.touchscreen.tap(x, y);
    await expect(
      page.getByRole("region", { name: "Giulia" }).getByRole("status"),
    ).toHaveText("41");
  });

  test("going back to setup ignores a repeated tap too", async ({ page }) => {
    await button(page, "Start game").tap();
    await expectStarted(page, SIX);
    await lookAtPage(page);
    await leaveGame(page);

    await button(page, "Player 3 goes first").tap();
    await lookAtPage(page);
    await expectNobodyGoesFirst(page);

    await button(page, "Player 3 goes first").tap();
    await expectGoesFirst(page, 3);
  });

  test("the keyboard keeps working right after the page changes", async ({
    page,
  }) => {
    await button(page, "Start game").press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("region", { name: "Anna" }).getByRole("status"),
    ).toHaveText("39");

    await button(page, "End game").press("Enter");
    await button(page, "Leave without a result").press("Enter");
    await button(page, "Yes, leave").press("Enter");
    await expectNames(page, SIX);
  });
});

test.describe("on a phone 360 px wide, with 6 players and two commanders each", () => {
  test.beforeEach(async ({ page }) => {
    await addPlayers(page, 2);
    for (const player of [1, 2, 3, 4, 5, 6]) {
      await addPartner(page, player).tap();
    }
  });

  async function expectNoSidewaysScroll(page: Page) {
    const { content, screen } = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      screen: window.innerWidth,
    }));
    expect(screen).toBe(360);
    expect(content).toBeLessThanOrEqual(360);
  }

  test("nothing scrolls sideways", async ({ page }) => {
    await expectNoSidewaysScroll(page);
    await button(page, "Start game").tap();
    // Also the message that nobody is chosen to go first.
    await expect(firstPlayerMessage(page)).toBeVisible();
    await expect(page.locator(".error")).toHaveCount(19);
    await expectNoSidewaysScroll(page);

    // The longest names, without a space where the line could break.
    const names = await page.getByRole("combobox").all();
    expect(names).toHaveLength(18);
    for (const [index, field] of names.entries()) {
      await field.fill(String(index + 1).padEnd(30, "W"));
    }
    await expectNoSidewaysScroll(page);
    await lookAtPage(page);
    await chooseFirst(page);
    await button(page, "Start game").tap();
    await expect(page.getByRole("region")).toHaveCount(6);
    await expectNoSidewaysScroll(page);
  });

  test("buttons and fields are large enough", async ({ page }) => {
    const controls = await page.locator("button, input").all();
    // 6 x (3 fields + 3 buttons), starting life with 2 buttons, and 6 more.
    expect(controls).toHaveLength(45);
    for (const control of controls) {
      const box = await control.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
    for (const field of await page.locator("input").all()) {
      const size = await field.evaluate((el) => getComputedStyle(el).fontSize);
      expect(parseFloat(size)).toBeGreaterThanOrEqual(16);
    }
  });

  test("the page can be zoomed with two fingers", async ({ page }) => {
    const client = await page.context().newCDPSession(page);
    await client.send("Input.synthesizePinchGesture", {
      x: 180,
      y: 300,
      scaleFactor: 2,
    });
    await expect
      .poll(() => page.evaluate(() => window.visualViewport?.scale))
      .toBeGreaterThan(1.5);
  });
});

test.describe("the note that the app is unofficial", () => {
  const POLICY = "https://company.wizards.com/en/legal/fancontentpolicy";

  function note(page: Page) {
    return page.getByText("unofficial Fan Content");
  }

  function policyLink(page: Page) {
    return page.getByRole("link", { name: "Fan Content Policy", exact: true });
  }

  test("has the exact words, and is only on the setup screen", async ({
    page,
  }) => {
    await expect(note(page)).toHaveText(
      "komanda is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.",
    );
    await expect(policyLink(page)).toHaveAttribute("href", POLICY);

    for (const other of ["Past games", "Statistics"]) {
      await button(page, other).tap();
      await expect(
        page.getByRole("heading", { level: 1, name: other }),
      ).toBeVisible();
      await expect(note(page)).toHaveCount(0);
      await lookAtPage(page);
      await button(page, "Back").tap();
      await expect(note(page)).toBeVisible();
      await lookAtPage(page);
    }

    await fillPlayers(page, FOUR);
    await button(page, "Start game").tap();
    await expectStarted(page, FOUR);
    await expect(note(page)).toHaveCount(0);
    await lookAtPage(page);
    await endWith(page, "Draw");
    await expect(button(page, "New game")).toBeVisible();
    await expect(note(page)).toHaveCount(0);
  });

  test("its link opens another page, which learns nothing about the app", async ({
    page,
    context,
  }) => {
    // Stands in for the real page, so that the test needs no connection.
    const referrers: (string | undefined)[] = [];
    await context.route(POLICY, async (route) => {
      referrers.push((await route.request().allHeaders()).referer);
      await route.fulfill({ contentType: "text/html", body: "The policy" });
    });
    await fillPlayers(page, FOUR);
    const address = page.url();

    async function expectOpens(open: () => Promise<void>) {
      const opened = context.waitForEvent("page");
      await open();
      const other = await opened;
      await expect(other.getByText("The policy")).toBeVisible();
      expect(other.url()).toBe(POLICY);
      expect(
        await other.evaluate(() => [window.opener, document.referrer]),
      ).toEqual([null, ""]);
      await other.close();

      expect(page.url()).toBe(address);
      await expectNames(page, FOUR);
    }
    await expectOpens(() => policyLink(page).tap());
    await button(page, "Start game").focus();
    await page.keyboard.press("Tab");
    await expect(policyLink(page)).toBeFocused();
    await expectOpens(() => page.keyboard.press("Enter"));
    expect(referrers).toEqual([undefined, undefined]);
  });

  test("fits below everything but the version at 360x640 with 6 players, also with larger text", async ({
    page,
  }) => {
    await addPlayers(page, 2);
    for (const scale of [1, 1.5]) {
      const sizes = await page.evaluate((scale) => {
        // All sizes are read before the first one changes, because they are inherited.
        const texts = [...document.querySelectorAll<HTMLElement>("main *")];
        const fontSizes = texts.map((text) =>
          parseFloat(getComputedStyle(text).fontSize),
        );
        texts.forEach((text, index) => {
          text.style.fontSize = `${fontSizes[index] * scale}px`;
        });
        scrollTo(0, document.documentElement.scrollHeight);

        const note = document.querySelector<HTMLElement>(".unofficial")!;
        const link = note.querySelector("a")!;
        const main = document.querySelector("main")!;
        const version = document.querySelector(".version")!;
        const box = note.getBoundingClientRect();
        const { left, right, top, bottom } = link.getBoundingClientRect();
        const middle = (left + right) / 2;
        const isLink = (y: number) =>
          document.elementFromPoint(middle, y) === link;
        let touchTop = (top + bottom) / 2;
        let touchBottom = touchTop;
        while (isLink(touchTop - 1)) touchTop--;
        while (isLink(touchBottom + 1)) touchBottom++;
        const lowestOther = Math.max(
          ...[...main.children]
            .filter((part) => part !== note && part !== version)
            .map((part) => part.getBoundingClientRect().bottom),
        );
        const width = document.documentElement.scrollWidth;
        note.style.display = "none";
        const widthWithout = document.documentElement.scrollWidth;
        note.style.display = "";
        return {
          fontSize: parseFloat(getComputedStyle(note).fontSize),
          underline: getComputedStyle(link).textDecorationLine,
          touchHeight: touchBottom - touchTop,
          spaceAboveTouch: touchTop - lowestOther,
          spaceBelowTouch: version.getBoundingClientRect().top - touchBottom,
          spaceBelow: version.getBoundingClientRect().top - box.bottom,
          isOnScreen:
            box.left >= 0 &&
            box.right <= innerWidth &&
            box.bottom <= innerHeight,
          isCut: note.scrollWidth > note.clientWidth,
          width,
          widthWithout,
        };
      }, scale);
      expect(sizes).toMatchObject({
        underline: "underline",
        isOnScreen: true,
        isCut: false,
      });
      expect(sizes.fontSize).toBeGreaterThanOrEqual(12 * scale);
      expect(sizes.touchHeight).toBeGreaterThanOrEqual(43);
      expect(sizes.spaceAboveTouch).toBeGreaterThan(0);
      expect(sizes.spaceBelowTouch).toBeGreaterThan(0);
      expect(sizes.spaceBelow).toBeGreaterThan(0);
      expect(sizes.width).toBe(sizes.widthWithout);
      if (scale === 1) expect(sizes.width).toBe(360);
    }
  });
});

test.describe("when crypto.randomUUID does not exist, as over plain http", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      delete (Crypto.prototype as Partial<Crypto>).randomUUID;
    });
    await page.reload();
  });

  test("a game starts and life changes", async ({ page }) => {
    expect(await page.evaluate(() => "randomUUID" in crypto)).toBe(false);
    await addPlayers(page, 1);
    await addPartner(page, 1).tap();
    await secondCommanderField(page, 1).fill("Partner of Anna");
    await fillPlayers(page, [...FOUR, "Giulia"]);
    await button(page, "Start game").tap();
    await expectStarted(page, [...FOUR, "Giulia"]);
    await lookAtPage(page);
    await button(page, "Anna loses 1").tap();
    await button(page, "History").tap();
    await expect(page.getByRole("listitem")).toHaveText([
      "Anna loses 1, now at 39",
    ]);
  });
});
