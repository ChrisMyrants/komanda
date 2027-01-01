import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import {
  answer,
  area,
  closePanel,
  dialog,
  expectDamage,
  expectHistory,
  expectInGame,
  expectLife,
  expectMarks,
  expectNoQuestion,
  expectPanelLife,
  expectPoison,
  expectQuestion,
  expectWaiting,
  expectWinnerQuestion,
  fingerOn,
  FOUR,
  inDialog,
  marks,
  openPanel,
  plusDamage,
  pressTimes,
  SIX,
  startGame,
  tapTimes,
  useFingers,
  waitForTaps,
} from "./gamePage";
import {
  addPartner,
  button,
  chooseFirst,
  commanderField,
  controlAt,
  lookAtPage,
  nameField,
  secondCommanderField,
} from "./setupPage";

const THREE = ["Anna", "Marco", "Sara"];
const TWO = ["Anna", "Marco"];

/** Opens the panel of a player, gives them damage, and closes it. */
async function giveDamage(
  page: Page,
  player: string,
  owner: string,
  amount: number,
) {
  await openPanel(page, player);
  await pressTimes(plusDamage(page, player, owner), amount);
  await closePanel(page);
}

async function givePoison(page: Page, player: string, amount: number) {
  await openPanel(page, player);
  await pressTimes(inDialog(page, `${player} gets 1 poison`), amount);
  await closePanel(page);
}

/** Whether a button of the panel is above the part that stays at the bottom. */
async function isInSight(page: Page, button: Locator) {
  const box = await button.boundingBox();
  const bottom = await dialog(page).locator(".panel-bottom").boundingBox();
  if (!box || !bottom) throw new Error("A part of the panel is missing");
  return box.y + box.height <= bottom.y;
}

function scrollToEnd(page: Page) {
  return dialog(page).evaluate((panel) => {
    panel.scrollTop = panel.scrollHeight;
  });
}

/**
 * Whether people see the sign that the panel goes on below. It is always there,
 * but at the end it has the colour of what is under it. So this compares what
 * the screen looks like with it and without it.
 */
async function showsMoreBelow(page: Page) {
  const withSign = await lookOf(page);
  const style = await page.addStyleTag({
    content: ".panel-bottom::before { visibility: hidden }",
  });
  const without = await lookOf(page);
  await style.evaluate((element) => (element as Element).remove());
  return (await largestDifference(page, withSign, without)) > VISIBLE;
}

/** Of 255. Rounding alone makes a difference of 1 or 2, which nobody sees. */
const VISIBLE = 20;

/** The part that scrolls. Browsers draw the buttons below it a little differently. */
async function lookOf(page: Page): Promise<string> {
  const bottom = await dialog(page).locator(".panel-bottom").boundingBox();
  if (!bottom) throw new Error("The bottom of the panel is missing");
  const clip = { x: 0, y: 0, width: bottom.width, height: bottom.y };
  return (await page.screenshot({ clip })).toString("base64");
}

/** The largest difference in red, green or blue between two screenshots. */
function largestDifference(page: Page, ...images: [string, string]) {
  return page.evaluate(async (sources) => {
    const [one, other] = await Promise.all(
      sources.map(async (source) => {
        const image = new Image();
        image.src = `data:image/png;base64,${source}`;
        await image.decode();
        const { width, height } = image;
        const context = new OffscreenCanvas(width, height).getContext("2d");
        if (!context) throw new Error("The page cannot draw");
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, width, height).data;
      }),
    );
    return one.reduce(
      (largest, value, index) =>
        Math.max(largest, Math.abs(value - other[index])),
      0,
    );
  }, images);
}

test.describe("the panel", () => {
  test("damage from each commander, also the player's own", async ({
    page,
  }) => {
    await startGame(page, THREE);
    await expectMarks(page, "Anna", 0, 0);
    await openPanel(page, "Anna");
    await expectPanelLife(page, "Anna", 40);
    await expect(dialog(page).getByRole("listitem")).toHaveText([
      "Commander of AnnaAnna0+1",
      "Commander of MarcoMarco0+1",
      "Commander of SaraSara0+1",
    ]);

    // Shows at once, while the taps still wait.
    for (let i = 0; i < 3; i++) await plusDamage(page, "Anna", "Marco").tap();
    await expectDamage(page, "Marco", 3);
    await expectPanelLife(page, "Anna", 37);
    for (let i = 0; i < 2; i++) await plusDamage(page, "Anna", "Sara").tap();
    await plusDamage(page, "Anna", "Anna").tap();
    await expectDamage(page, "Anna", 1);
    await expectDamage(page, "Marco", 3);
    await expectDamage(page, "Sara", 2);
    await expectPanelLife(page, "Anna", 34);
    await closePanel(page);

    // The highest one, not the sum.
    await expectMarks(page, "Anna", 3, 0);
    await expectLife(page, "Anna", 34);
    await expectMarks(page, "Marco", 0, 0);
    await expectLife(page, "Marco", 40);
    await expectHistory(page, [
      "Anna takes 1 from Commander of Anna, now at 34",
      "Anna takes 2 from Commander of Sara, now at 35",
      "Anna takes 3 from Commander of Marco, now at 37",
    ]);
  });

  test("a second commander has its own line and its own damage", async ({
    page,
  }) => {
    await page.goto("/");
    for (const player of [4, 3]) {
      await button(page, `Remove player ${player}`).tap();
    }
    for (const [index, name] of TWO.entries()) {
      await nameField(page, index + 1).fill(name);
      await commanderField(page, index + 1).fill(`First of ${name}`);
    }
    await addPartner(page, 2).tap();
    await secondCommanderField(page, 2).fill("Second of Marco");
    await chooseFirst(page);
    await button(page, "Start game").tap();
    await expect(area(page, "Anna")).toBeVisible();
    await lookAtPage(page);

    await openPanel(page, "Anna");
    const plus = (commander: string) =>
      inDialog(page, `1 damage to Anna from ${commander} of Marco`);
    await pressTimes(plus("First of Marco"), 20);
    await pressTimes(plus("Second of Marco"), 19);
    await expect(dialog(page).getByRole("listitem")).toHaveText([
      "First of AnnaAnna0+1",
      "First of MarcoMarco20+1",
      "Second of MarcoMarco19+1",
    ]);
    await expectPanelLife(page, "Anna", 1);
    await closePanel(page);
    // 39 in total, but no commander alone has reached 21.
    await expectMarks(page, "Anna", 20, 0);
    await expectNoQuestion(page);
  });

  test("poison goes up and down to 0, and changes no life", async ({
    page,
  }) => {
    await startGame(page);
    await openPanel(page, "Anna");
    const minus = inDialog(page, "Anna loses 1 poison");
    const plus = inDialog(page, "Anna gets 1 poison");
    await expect(minus).toBeDisabled();

    for (let i = 0; i < 3; i++) await plus.tap();
    await expectPoison(page, 3);
    await closePanel(page);
    await expectMarks(page, "Anna", 0, 3);
    await expectLife(page, "Anna", 40);

    await openPanel(page, "Anna");
    for (let i = 0; i < 3; i++) await minus.tap();
    await expectPoison(page, 0);
    await expect(minus).toBeDisabled();
    await expectPanelLife(page, "Anna", 40);
    await closePanel(page);
    await expectHistory(page, [
      "Anna loses 3 poison, now at 0",
      "Anna gets 3 poison, now at 3",
    ]);
  });

  test("undo takes back waiting and finished changes, and says which", async ({
    page,
  }) => {
    await startGame(page);
    await openPanel(page, "Anna");
    const undo = inDialog(page, "Undo");
    await expect(undo).toBeDisabled();

    // One change of each kind that is finished, and one that waits.
    for (let i = 0; i < 2; i++) await plusDamage(page, "Anna", "Marco").tap();
    await inDialog(page, "Anna gets 1 poison").tap();
    await waitForTaps(page);
    await inDialog(page, "Anna gets 1 poison").tap();
    await plusDamage(page, "Anna", "Marco").tap();
    await expectDamage(page, "Marco", 3);
    await expectPoison(page, 2);

    const steps = [
      { undone: "Anna takes 1 from Commander of Marco", damage: 2, poison: 2 },
      { undone: "Anna gets 1 poison", damage: 2, poison: 1 },
      { undone: "Anna gets 1 poison", damage: 2, poison: 0 },
      { undone: "Anna takes 2 from Commander of Marco", damage: 0, poison: 0 },
    ];
    for (const { undone, damage, poison } of steps) {
      await undo.tap();
      await expect(
        dialog(page).getByText(`Undone: ${undone}`, { exact: true }),
      ).toBeVisible();
      await expectDamage(page, "Marco", damage);
      await expectPoison(page, poison);
      await expectPanelLife(page, "Anna", 40 - damage);
    }
    await expect(undo).toBeDisabled();
  });

  test("counts life that still waits, and closing adds everything", async ({
    page,
  }) => {
    await startGame(page);
    await tapTimes(page, "Anna loses 1", 2);
    await marks(page, "Anna").tap();
    await expectPanelLife(page, "Anna", 38);
    await lookAtPage(page);
    await plusDamage(page, "Anna", "Luca").tap();
    await expectPanelLife(page, "Anna", 37);

    await inDialog(page, "Back to the game").tap();
    await expect(dialog(page)).toHaveCount(0);
    // At once, not after the usual wait.
    await expect(area(page, "Anna").locator(".waiting")).toHaveText("", {
      timeout: 300,
    });
    await lookAtPage(page);
    await expectHistory(page, [
      "Anna takes 1 from Commander of Luca, now at 37",
      "Anna loses 2, now at 38",
    ]);
  });

  test("shows that it scrolls while something is out of sight", async ({
    page,
  }) => {
    await startGame(page, SIX);
    await openPanel(page, "Anna");
    const poison = inDialog(page, "Anna gets 1 poison");
    // Wherever the bottom cuts the panel: through a line, or between two.
    for (let height = 640; height > 560; height -= 8) {
      await page.setViewportSize({ width: 360, height });
      expect(await isInSight(page, poison)).toBe(false);
      expect(await showsMoreBelow(page), `${height}px high`).toBe(true);
    }

    await page.setViewportSize({ width: 360, height: 640 });
    await scrollToEnd(page);
    expect(await isInSight(page, poison)).toBe(true);
    expect(await isInSight(page, inDialog(page, "Anna concedes"))).toBe(true);
    expect(await showsMoreBelow(page)).toBe(false);
    await poison.tap();
    await expectPoison(page, 1);
  });

  test("shows no sign of more when everything fits", async ({ page }) => {
    await startGame(page, TWO);
    await openPanel(page, "Anna");
    expect(await isInSight(page, inDialog(page, "Anna concedes"))).toBe(true);
    expect(await showsMoreBelow(page)).toBe(false);
  });

  test("a finger that scrolls it presses nothing", async ({ page }) => {
    await startGame(page, SIX);
    await page.setViewportSize({ width: 360, height: 400 });
    await openPanel(page, "Anna");
    const plus = plusDamage(page, "Anna", "Sara");
    const box = await plus.boundingBox();
    if (!box) throw new Error("The button is not on the page");
    const finger = { id: 1, x: box.x + 20, y: box.y + 20 };
    const fingers = await useFingers(page);
    await fingers.down(finger);
    for (let moved = 20; moved <= 120; moved += 20) {
      await fingers.move({ ...finger, y: finger.y - moved });
    }
    await fingers.up();

    await expect
      .poll(() => dialog(page).evaluate((panel) => panel.scrollTop))
      .toBeGreaterThan(50);
    await expectDamage(page, "Sara", 0);
    await expectPanelLife(page, "Anna", 40);
  });
});

test.describe("the question", () => {
  test("comes at 0 life, not at 1, and not while the taps wait", async ({
    page,
  }) => {
    await startGame(page, THREE, 2);
    await button(page, "Anna loses 1").tap();
    await expectWaiting(page, "Anna", "-1");
    await expectWaiting(page, "Anna", "");
    await expectNoQuestion(page);

    await button(page, "Anna loses 1").tap();
    await expectLife(page, "Anna", 0);
    await lookAtPage(page);
    await expectWaiting(page, "Anna", "-1");
    await expect(dialog(page)).toHaveCount(0);
    await expectQuestion(page, "Anna", ["0 life"]);
  });

  test("comes at 21 damage, not at 20, and not while the panel is open", async ({
    page,
  }) => {
    await startGame(page, THREE);
    await giveDamage(page, "Anna", "Marco", 20);
    await expectNoQuestion(page);

    await openPanel(page, "Anna");
    await plusDamage(page, "Anna", "Marco").tap();
    await waitForTaps(page);
    await expectPanelLife(page, "Anna", 19);
    await inDialog(page, "Back to the game").tap();
    await expectQuestion(page, "Anna", [
      "21 damage from Commander of Marco (Marco)",
    ]);
  });

  test("comes at 10 poison, not at 9", async ({ page }) => {
    await startGame(page, THREE);
    await givePoison(page, "Anna", 9);
    await expectNoQuestion(page);
    await givePoison(page, "Anna", 1);
    await expectQuestion(page, "Anna", ["10 poison counters"]);
  });

  test("names every reason, and waits until the history is closed", async ({
    page,
  }) => {
    await startGame(page, THREE);
    await openPanel(page, "Anna");
    await pressTimes(plusDamage(page, "Anna", "Marco"), 21);
    await pressTimes(plusDamage(page, "Anna", "Sara"), 22);
    await pressTimes(inDialog(page, "Anna gets 1 poison"), 11);
    await closePanel(page);
    await expectQuestion(page, "Anna", [
      "-3 life",
      "21 damage from Commander of Marco (Marco)",
      "22 damage from Commander of Sara (Sara)",
      "11 poison counters",
    ]);
    await answer(page, "Keep playing");
    await expectNoQuestion(page);

    await pressTimes(button(page, "Marco loses 1"), 40);
    await button(page, "History").tap();
    await expect(dialog(page)).toHaveAccessibleName("History");
    await lookAtPage(page);
    await button(page, "Close").tap();
    await expectQuestion(page, "Marco", ["0 life"]);
  });

  test("after 'Keep playing' it comes only for a new reason, or one that came back", async ({
    page,
  }) => {
    await startGame(page, THREE, 30);
    await giveDamage(page, "Anna", "Marco", 21);
    await expectQuestion(page, "Anna", [
      "21 damage from Commander of Marco (Marco)",
    ]);
    await answer(page, "Keep playing");
    await expectNoQuestion(page);
    // The same reason again.
    await giveDamage(page, "Anna", "Marco", 1);
    await expectNoQuestion(page);

    // A new reason: no life left. Then another commander.
    await pressTimes(button(page, "Anna loses 1"), 8);
    await expectQuestion(page, "Anna", [
      "0 life",
      "22 damage from Commander of Marco (Marco)",
    ]);
    await answer(page, "Keep playing");
    await expectNoQuestion(page);
    await giveDamage(page, "Anna", "Sara", 21);
    await expectQuestion(page, "Anna", [
      "-21 life",
      "22 damage from Commander of Marco (Marco)",
      "21 damage from Commander of Sara (Sara)",
    ]);
    await answer(page, "Keep playing");
    await expectNoQuestion(page);

    // The life goes away as a reason, and comes back.
    await pressTimes(button(page, "Anna gains 1"), 22);
    await waitForTaps(page);
    await expectNoQuestion(page);
    await button(page, "Anna loses 1").tap();
    await expectQuestion(page, "Anna", [
      "0 life",
      "22 damage from Commander of Marco (Marco)",
      "21 damage from Commander of Sara (Sara)",
    ]);
  });

  test("'Yes, out' greys the area, and undo brings the player back", async ({
    page,
  }) => {
    await startGame(page, THREE, 5);
    const colour = () =>
      area(page, "Anna").evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
    const before = await colour();
    await pressTimes(button(page, "Anna loses 1"), 5);
    await expectQuestion(page, "Anna", ["0 life"]);
    await answer(page, "Yes, out");

    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByText("Anna is eliminated")).toBeVisible();
    await expect(area(page, "Anna")).toContainText("Out");
    expect(await colour()).toBe("rgb(58, 58, 58)");
    await expectInGame(page, "Anna", false);
    await expectInGame(page, "Marco", true);
    await expectNoQuestion(page);

    // Another player can still take damage from her commander.
    await openPanel(page, "Marco");
    await plusDamage(page, "Marco", "Anna").tap();
    await expectDamage(page, "Anna", 1);
    await expectPanelLife(page, "Marco", 4);
    await closePanel(page);

    await button(page, "Undo").tap();
    await expectLife(page, "Marco", 5);
    await expectInGame(page, "Anna", false);
    await button(page, "Undo").tap();
    await expect(page.getByText("Undone: Anna is eliminated")).toBeVisible();
    expect(await colour()).toBe(before);
    await expect(area(page, "Anna")).not.toContainText("Out");
    // She is still at 0 life, and nobody has said "Keep playing".
    await expectQuestion(page, "Anna", ["0 life"]);
    await answer(page, "Keep playing");
    await expectNoQuestion(page);
    await expectInGame(page, "Anna", true);
  });

  test("two players are asked about in turn, and the taps of others stay", async ({
    page,
  }) => {
    await startGame(page, THREE, 3);
    await pressTimes(button(page, "Marco loses 1"), 3);
    await pressTimes(button(page, "Anna loses 1"), 3);
    await page.waitForTimeout(700);
    await tapTimes(page, "Sara gains 1", 2);

    // Marco was the first to reach 0.
    await expectQuestion(page, "Marco", ["0 life"]);
    await answer(page, "Yes, out");
    await expectQuestion(page, "Anna", ["0 life"]);
    await answer(page, "Keep playing");
    await expectNoQuestion(page);
    await expectInGame(page, "Anna", true);
    await expectInGame(page, "Marco", false);
    await expectLife(page, "Sara", 5);
    await waitForTaps(page);
    await expectHistory(page, [
      "Marco is eliminated",
      "Sara gains 2, now at 5",
      "Anna loses 3, now at 0",
      "Marco loses 3, now at 0",
    ]);
  });

  for (const words of ["Yes, out", "Keep playing"] as const) {
    test(`stays about the same player until '${words}'`, async ({ page }) => {
      await startGame(page, FOUR, 3);
      await pressTimes(button(page, "Marco loses 1"), 3);
      // Anna is earlier in the list. Her taps still wait when he is asked about.
      await page.waitForTimeout(900);
      await pressTimes(button(page, "Anna loses 1"), 3);
      await expect(dialog(page)).toHaveAccessibleName("Is Marco out?");
      await expectWaiting(page, "Anna", "-3");
      await expectWaiting(page, "Anna", "");

      await expectQuestion(page, "Marco", ["0 life"]);
      await answer(page, words);
      await expectQuestion(page, "Anna", ["0 life"]);
      await answer(page, "Keep playing");
      await expectNoQuestion(page);
      await expectInGame(page, "Marco", words === "Keep playing");
      await expectInGame(page, "Anna", true);
    });
  }

  test("of the last two players, only one can go out", async ({ page }) => {
    await startGame(page, TWO, 3);
    await pressTimes(button(page, "Anna loses 1"), 3);
    await pressTimes(button(page, "Marco loses 1"), 3);
    await expectQuestion(page, "Anna", ["0 life"]);
    await answer(page, "Yes, out");

    await expectWinnerQuestion(page, "Marco");
    await answer(page, "Keep playing");
    await expectNoQuestion(page);
    await expectInGame(page, "Anna", false);
    await expectInGame(page, "Marco", true);
  });
});

test("'Out' and 'Concede' work without a suggestion, but not for the last player", async ({
  page,
}) => {
  await startGame(page, THREE);
  await openPanel(page, "Anna");
  await plusDamage(page, "Anna", "Sara").tap();
  await inDialog(page, "Anna is out").tap();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText("Anna is eliminated")).toBeVisible();
  await expect(area(page, "Anna")).toContainText("Out");
  await expectInGame(page, "Anna", false);
  await lookAtPage(page);

  await openPanel(page, "Marco");
  await inDialog(page, "Marco concedes").tap();
  await expectWinnerQuestion(page, "Sara");
  await answer(page, "Keep playing");
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText("Marco concedes")).toBeVisible();
  await expect(area(page, "Marco")).toContainText("Conceded");
  await expectInGame(page, "Marco", false);
  await lookAtPage(page);

  await openPanel(page, "Sara");
  await expect(inDialog(page, "Sara is out")).toBeDisabled();
  await expect(inDialog(page, "Sara concedes")).toBeDisabled();
  await closePanel(page);

  await button(page, "Undo").tap();
  await expect(page.getByText("Undone: Marco concedes")).toBeVisible();
  await expectInGame(page, "Marco", true);
  await button(page, "Undo").tap();
  await expect(page.getByText("Undone: Anna is eliminated")).toBeVisible();
  await expectInGame(page, "Anna", true);
  // The damage that was waiting when she went out is a change of its own.
  await expectLife(page, "Anna", 39);
  await expectHistory(page, ["Anna takes 1 from Commander of Sara, now at 39"]);
});

test("the history shows every type of event", async ({ page }) => {
  await startGame(page);
  await button(page, "Anna gains 1").tap();
  await openPanel(page, "Anna");
  await plusDamage(page, "Anna", "Marco").tap();
  await pressTimes(inDialog(page, "Anna gets 1 poison"), 2);
  await waitForTaps(page);
  await inDialog(page, "Anna loses 1 poison").tap();
  await inDialog(page, "Anna concedes").tap();
  await expect(dialog(page)).toHaveCount(0);
  await lookAtPage(page);
  await openPanel(page, "Luca");
  await inDialog(page, "Luca is out").tap();
  await expect(dialog(page)).toHaveCount(0);
  await lookAtPage(page);

  await expectHistory(page, [
    "Luca is eliminated",
    "Anna concedes",
    "Anna loses 1 poison, now at 1",
    "Anna gets 2 poison, now at 2",
    "Anna takes 1 from Commander of Marco, now at 40",
    "Anna gains 1, now at 41",
  ]);
});

test("6 players with two commanders each and long names fit", async ({
  page,
}) => {
  // The widest letters, without a space where the line could break.
  const names = SIX.map((name) => name.padEnd(30, "W"));
  await page.goto("/");
  for (let i = 4; i < 6; i++) await button(page, "+ Add player").tap();
  for (const [index, name] of names.entries()) {
    const player = index + 1;
    await nameField(page, player).fill(name);
    await commanderField(page, player).fill(`${player}`.padEnd(30, "M"));
    await addPartner(page, player).tap();
    await secondCommanderField(page, player).fill(`${player}`.padEnd(30, "W"));
  }
  await chooseFirst(page);
  await button(page, "Start game").tap();
  await expect(area(page, names[0])).toBeVisible();
  await lookAtPage(page);

  // High numbers, on the player who also goes first.
  await openPanel(page, names[0]);
  const buttons = await dialog(page).getByRole("button").all();
  expect(buttons).toHaveLength(12 + 6);
  for (const one of buttons) {
    const box = await one.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
  await pressTimes(buttons[0], 100);
  await pressTimes(inDialog(page, `${names[0]} gets 1 poison`), 100);
  await expectPoison(page, 100);
  const panel = await dialog(page).evaluate((element) => ({
    width: element.clientWidth,
    contentWidth: element.scrollWidth,
  }));
  expect(panel).toEqual({ width: 360, contentWidth: 360 });

  await closePanel(page);
  const question = await dialog(page).evaluate((element) => ({
    tooWide: element.scrollWidth > element.clientWidth,
    right: element.getBoundingClientRect().right,
  }));
  expect(question.tooWide).toBe(false);
  expect(question.right).toBeLessThanOrEqual(360);
  await answer(page, "Keep playing");
  await expect(dialog(page)).toHaveCount(0);

  const screen = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  }));
  expect(screen).toEqual({ width: 360, height: 640 });

  // The button is inside its area, and covers neither the life nor the name.
  for (const name of names) {
    const boxes = await Promise.all(
      [
        area(page, name),
        marks(page, name),
        area(page, name).getByRole("status"),
        area(page, name).getByRole("heading"),
      ].map((part) => part.boundingBox()),
    );
    const [outer, mark, ...texts] = boxes.map((box) => {
      if (!box) throw new Error("A part of the area is missing");
      const { x, y, width, height } = box;
      return { left: x, top: y, right: x + width, bottom: y + height };
    });
    expect(mark.left).toBeGreaterThanOrEqual(outer.left);
    expect(mark.top).toBeGreaterThanOrEqual(outer.top);
    expect(mark.right).toBeLessThanOrEqual(outer.right);
    expect(mark.bottom).toBeLessThanOrEqual(outer.bottom);
    for (const text of texts) {
      // Half a pixel, for the rounding of a turned area.
      const apart =
        mark.right <= text.left + 0.5 ||
        text.right <= mark.left + 0.5 ||
        mark.bottom <= text.top + 0.5 ||
        text.bottom <= mark.top + 0.5;
      expect(apart).toBe(true);
    }
  }
});

test.describe("a tap that comes too early does nothing", () => {
  test("right after the panel opens and closes", async ({ page }) => {
    await startGame(page);
    // Where things are, so that the early taps below lose no time.
    await openPanel(page, "Anna");
    const plus = await plusDamage(page, "Anna", "Marco").boundingBox();
    const back = await inDialog(page, "Back to the game").boundingBox();
    if (!plus || !back) throw new Error("A button is missing");
    await closePanel(page);

    await marks(page, "Anna").tap();
    await page.touchscreen.tap(plus.x + 20, plus.y + 20);
    await lookAtPage(page);
    await expectDamage(page, "Marco", 0);
    await page.touchscreen.tap(plus.x + 20, plus.y + 20);
    await expectDamage(page, "Marco", 1);

    const x = back.x + back.width / 2;
    const y = back.y + back.height / 2;
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
    await expect(dialog(page)).toHaveCount(0);
    expect(await controlAt(page, x, y)).toBe("Luca loses 1");
    await lookAtPage(page);
    await expectLife(page, "Luca", 40);
    await page.touchscreen.tap(x, y);
    await expectLife(page, "Luca", 39);
  });

  test("right after the question appears and is answered", async ({ page }) => {
    await startGame(page, SIX, 3);
    await pressTimes(button(page, "Anna loses 1"), 3);
    await expectQuestion(page, "Anna", ["0 life"]);
    const yes = await inDialog(page, "Yes, out").boundingBox();
    if (!yes) throw new Error("The answer is missing");
    const x = yes.x + yes.width / 2;
    const y = yes.y + yes.height / 2;
    await answer(page, "Keep playing");
    await expectNoQuestion(page);

    // The question appears by itself. The next tap was meant for the life.
    await pressTimes(button(page, "Marco loses 1"), 3);
    await expect(dialog(page)).toBeVisible();
    await page.touchscreen.tap(x, y);
    await expectQuestion(page, "Marco", ["0 life"]);

    const under = "Luca loses 1";
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
    await expect(dialog(page)).toHaveCount(0);
    expect(await controlAt(page, x, y)).toBe(under);
    await lookAtPage(page);
    await expectInGame(page, "Marco", false);
    await expectLife(page, "Luca", 3);
    await page.touchscreen.tap(x, y);
    await expectLife(page, "Luca", 2);
  });
});

test("a finger that was already down when the page changed presses nothing", async ({
  page,
}) => {
  await startGame(page, FOUR, 3);
  const fingers = await useFingers(page);
  const resting = await fingerOn(page, "Luca gains 1", 1);

  // A question that appears by itself, and is answered after the finger is lifted.
  await pressTimes(button(page, "Anna loses 1"), 3);
  await fingers.down(resting);
  await expectQuestion(page, "Anna", ["0 life"]);
  await lookAtPage(page);
  await fingers.up();
  await answer(page, "Keep playing");
  await expectNoQuestion(page);
  await expectLife(page, "Luca", 3);

  // The panel, opened by someone else.
  await fingers.down(resting);
  await pressTimes(marks(page, "Anna"), 1);
  await expectPanelLife(page, "Anna", 0);
  await lookAtPage(page);
  await lookAtPage(page);
  await fingers.up();
  await closePanel(page);
  await expectLife(page, "Luca", 3);

  // A new tap counts again.
  await button(page, "Luca gains 1").tap();
  await expectLife(page, "Luca", 4);
});

test("the panel works while another finger is on the screen", async ({
  page,
}) => {
  await startGame(page);
  const fingers = await useFingers(page);
  const resting = await fingerOn(page, "Luca gains 1", 1);
  const place = await marks(page, "Anna").boundingBox();
  if (!place) throw new Error("The button is missing");
  await fingers.down(resting);
  const second = { id: 2, x: place.x + 20, y: place.y + 20 };
  await fingers.down(resting, second);
  await fingers.up(second);
  await expectPanelLife(page, "Anna", 40);
  await lookAtPage(page);

  const plus = await plusDamage(page, "Anna", "Marco").boundingBox();
  if (!plus) throw new Error("The button is missing");
  const third = { id: 3, x: plus.x + 20, y: plus.y + 20 };
  await fingers.down(resting, third);
  await fingers.up(third);
  await expectDamage(page, "Marco", 1);
});

test("damage, poison and the question with the keyboard only", async ({
  page,
}) => {
  await startGame(page, THREE);
  const { keyboard } = page;
  for (let i = 0; i < 3; i++) await keyboard.press("Tab");
  await expect(marks(page, "Anna")).toBeFocused();
  await keyboard.press("Enter");

  await expect(plusDamage(page, "Anna", "Anna")).toBeFocused();
  await keyboard.press("Tab");
  await expect(plusDamage(page, "Anna", "Marco")).toBeFocused();
  for (let i = 0; i < 21; i++) await keyboard.press("Enter");
  await expectDamage(page, "Marco", 21);
  await keyboard.press("Tab");
  // Minus is disabled, so plus comes next.
  await keyboard.press("Tab");
  await expect(inDialog(page, "Anna gets 1 poison")).toBeFocused();
  await keyboard.press("Space");
  await expectPoison(page, 1);
  await keyboard.press("Escape");

  await expect(dialog(page)).toHaveAccessibleName("Is Anna out?");
  await expect(inDialog(page, "Keep playing")).toBeFocused();
  await keyboard.press("Enter");
  await expect(dialog(page)).toHaveCount(0);
  await expect(marks(page, "Anna")).toBeFocused();
  await expectMarks(page, "Anna", 21, 1);

  // Out: her button no longer works, so the focus goes to "Undo".
  await pressTimes(button(page, "Anna loses 1"), 19);
  await expect(dialog(page)).toHaveAccessibleName("Is Anna out?");
  await keyboard.press("Tab");
  await expect(inDialog(page, "Yes, out")).toBeFocused();
  await keyboard.press("Enter");
  await expect(area(page, "Anna")).toContainText("Out");
  await expect(button(page, "Undo")).toBeFocused();
});
