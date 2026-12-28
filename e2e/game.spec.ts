import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  area,
  expectHistory,
  expectLife,
  expectWaiting,
  fingerOn,
  FOUR,
  marks,
  endWith,
  expectResult,
  middleOf,
  openEndGame,
  SIX,
  startGame,
  tapTimes,
  useFingers,
} from "./gamePage";
import {
  button,
  controlAt,
  expectNames,
  leaveGame,
  lookAtPage,
} from "./setupPage";

/** Where the bottom of each area points, for 2 to 6 players. */
const SEATS: Record<number, string[]> = {
  2: ["top", "bottom"],
  3: ["left", "right", "bottom"],
  4: ["left", "right", "left", "right"],
  5: ["left", "right", "left", "right", "bottom"],
  6: ["left", "right", "left", "right", "left", "right"],
};

for (const [count, sides] of Object.entries(SEATS)) {
  test(`${count} players: every area faces its player and fits`, async ({
    page,
  }) => {
    const names = SIX.slice(0, Number(count));
    await startGame(page, names);

    // Seen by its player, minus is on the left. So the place of minus and plus
    // on the screen tells how the area is turned.
    for (const [index, name] of names.entries()) {
      const minus = await middleOf(page, `${name} loses 1`);
      const plus = await middleOf(page, `${name} gains 1`);
      const right = Math.round(plus.x - minus.x);
      const down = Math.round(plus.y - minus.y);
      const side =
        down === 0
          ? right > 0
            ? "bottom"
            : "top"
          : down > 0
            ? "left"
            : "right";
      expect(`${name} ${side}`).toBe(`${name} ${sides[index]}`);

      // And the player reads the name above the life.
      const nameBox = await area(page, name).getByRole("heading").boundingBox();
      const lifeBox = await area(page, name).getByRole("status").boundingBox();
      if (!nameBox || !lifeBox) throw new Error("Name or life is missing");
      const above = {
        bottom: lifeBox.y - nameBox.y,
        top: nameBox.y - lifeBox.y,
        left: nameBox.x - lifeBox.x,
        right: lifeBox.x - nameBox.x,
      }[side];
      expect(above).toBeGreaterThan(0);
    }

    // Everything is inside the screen, and nothing lies over something else.
    const parts = await page
      .locator("section, .bar")
      .evaluateAll((elements) =>
        elements.map((element) => element.getBoundingClientRect().toJSON()),
      );
    expect(parts).toHaveLength(names.length + 1);
    for (const [index, a] of parts.entries()) {
      expect(a.left).toBeGreaterThanOrEqual(0);
      expect(a.top).toBeGreaterThanOrEqual(0);
      expect(a.right).toBeLessThanOrEqual(360);
      expect(a.bottom).toBeLessThanOrEqual(640);
      for (const b of parts.slice(index + 1)) {
        const apart =
          a.right <= b.left ||
          b.right <= a.left ||
          a.bottom <= b.top ||
          b.bottom <= a.top;
        expect(apart).toBe(true);
      }
    }
  });
}

test.describe("changing life", () => {
  test("seven fast taps show at once and become one change", async ({
    page,
  }) => {
    await startGame(page);
    await tapTimes(page, "Anna loses 1", 7);
    await expectLife(page, "Anna", 33);
    await expectWaiting(page, "Anna", "-7");

    // The sum goes away by itself, and the total stays.
    await expectWaiting(page, "Anna", "");
    await expectLife(page, "Anna", 33);
    await expectLife(page, "Marco", 40);
    await tapTimes(page, "Anna gains 1", 2);
    await expectWaiting(page, "Anna", "+2");

    await expectHistory(page, [
      "Anna gains 2, now at 35",
      "Anna loses 7, now at 33",
    ]);
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  });

  test("two players who tap with overlapping fingers get two changes", async ({
    page,
  }) => {
    await startGame(page);
    const anna = { ...(await middleOf(page, "Anna loses 1")), id: 1 };
    const luca = { ...(await middleOf(page, "Luca gains 1")), id: 2 };
    const client = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchEnd",
      touchPoints: { x: number; y: number; id: number }[],
    ) => client.send("Input.dispatchTouchEvent", { type, touchPoints });

    // Luca's finger is lifted first, so Anna's taps are the last ones.
    for (let i = 0; i < 3; i++) {
      await touch("touchStart", [anna]);
      await touch("touchStart", [anna, luca]);
      await touch("touchEnd", [luca]);
      await touch("touchEnd", []);
    }

    await expectWaiting(page, "Anna", "-3");
    await expectWaiting(page, "Luca", "+3");
    await expectHistory(page, [
      "Anna loses 3, now at 37",
      "Luca gains 3, now at 43",
    ]);
  });

  test("plus and then minus leaves no change", async ({ page }) => {
    await startGame(page);
    await button(page, "Sara gains 1").tap();
    await expect(button(page, "Undo")).toBeEnabled();
    await button(page, "Sara loses 1").tap();
    await expectLife(page, "Sara", 40);
    await expectWaiting(page, "Sara", "");
    await expect(button(page, "Undo")).toBeDisabled();
    await expectHistory(page, []);
  });

  test("a click with the mouse counts once", async ({ page }) => {
    await startGame(page);
    await button(page, "Anna loses 1").click();
    await expectLife(page, "Anna", 39);
  });

  test("two fingers can zoom, which changes no life", async ({ page }) => {
    await startGame(page);
    const client = await page.context().newCDPSession(page);
    await client.send("Input.synthesizePinchGesture", {
      x: 90,
      y: 130,
      scaleFactor: 2,
    });
    await expect
      .poll(() => page.evaluate(() => window.visualViewport?.scale))
      .toBeGreaterThan(1.5);
    for (const name of FOUR) await expectLife(page, name, 40);
  });
});

test("undo takes back one change at a time, the latest first", async ({
  page,
}) => {
  await startGame(page);
  const undone = page.getByText(/^Undone:/);
  await expect(button(page, "Undo")).toBeDisabled();

  await tapTimes(page, "Anna loses 1", 7);
  await expectWaiting(page, "Anna", "-7");
  await expectWaiting(page, "Anna", "");
  // These two still wait when undo is tapped. Marco's last tap comes first.
  await button(page, "Luca gains 1").tap();
  await button(page, "Marco loses 1").tap();
  await button(page, "Luca gains 1").tap();

  await button(page, "Undo").tap();
  await expect(undone).toHaveText("Undone: Luca gains 2");
  await expectLife(page, "Luca", 40);
  await expectLife(page, "Marco", 39);
  await expectWaiting(page, "Marco", "");

  await button(page, "Undo").tap();
  await expect(undone).toHaveText("Undone: Marco loses 1");
  await expectLife(page, "Marco", 40);
  await expectLife(page, "Anna", 33);

  await button(page, "Undo").tap();
  await expect(undone).toHaveText("Undone: Anna loses 7");
  await expectLife(page, "Anna", 40);
  await expect(button(page, "Undo")).toBeDisabled();
  await expectHistory(page, []);

  await button(page, "Anna loses 1").tap();
  await expect(undone).toHaveCount(0);
});

test.describe("history", () => {
  test("says when there is nothing in it", async ({ page }) => {
    await startGame(page);
    await button(page, "History").tap();
    await expect(page.getByRole("dialog")).toContainText(
      "Nothing has happened yet.",
    );
    await expect(page.getByRole("listitem")).toHaveCount(0);
  });

  test("lists the changes, newest first, with the waiting ones", async ({
    page,
  }) => {
    await startGame(page);
    await tapTimes(page, "Anna loses 1", 3);
    await expectWaiting(page, "Anna", "-3");
    await expectWaiting(page, "Anna", "");
    await tapTimes(page, "Sara gains 1", 2);
    await button(page, "Anna loses 1").tap();
    await button(page, "History").tap();
    await expect(page.getByRole("dialog")).toBeVisible();

    // Read once, without waiting: a moment later the taps would be added anyway.
    expect(await page.getByRole("listitem").allTextContents()).toEqual([
      "Anna loses 1, now at 36",
      "Sara gains 2, now at 42",
      "Anna loses 3, now at 37",
    ]);
    await lookAtPage(page);
    await button(page, "Close").tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Opening it has added them, once.
    await expectWaiting(page, "Anna", "");
    await expectLife(page, "Anna", 36);
    await expect(button(page, "History")).toBeFocused();
  });

  test("a second tap right after closing it does nothing", async ({ page }) => {
    await startGame(page);
    await button(page, "History").tap();
    await lookAtPage(page);
    const { x, y } = await middleOf(page, "Close");
    await page.touchscreen.tap(x, y);
    await expect
      .poll(() => controlAt(page, x, y), { intervals: [10] })
      .toBe("Marco gains 1");
    await page.touchscreen.tap(x, y);

    await lookAtPage(page);
    await expectLife(page, "Marco", 40);
    await page.touchscreen.tap(x, y);
    await expectLife(page, "Marco", 41);
  });
});

test("leaving asks first: no keeps the game, yes goes back", async ({
  page,
}) => {
  await startGame(page);
  await tapTimes(page, "Anna loses 1", 2);
  await openEndGame(page);
  await button(page, "Leave without a result").tap();
  await expect(
    page.getByRole("dialog", { name: "Leave this game?" }),
  ).toBeVisible();
  await expect(button(page, "No, keep playing")).toBeFocused();
  await lookAtPage(page);
  await button(page, "No, keep playing").tap();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, "End game")).toBeFocused();
  await expectLife(page, "Anna", 38);
  await lookAtPage(page);
  await expectHistory(page, ["Anna loses 2, now at 38"]);

  await leaveGame(page);
  await expectNames(page, FOUR);
});

test.describe("keeping the screen on", () => {
  /** Puts a stand-in in the browser, which writes down what it is asked. */
  async function replaceWakeLock(
    page: Page,
    kind: "works" | "refused" | "missing",
  ) {
    await page.addInitScript((kind) => {
      const calls: string[] = [];
      const request = async () => {
        calls.push("asked");
        if (kind === "refused") throw new DOMException("", "NotAllowedError");
        return { release: async () => void calls.push("released") };
      };
      Object.assign(window, { wakeLockCalls: calls });
      Object.defineProperty(navigator, "wakeLock", {
        value: kind === "missing" ? undefined : { request },
      });
    }, kind);
  }

  const calls = (page: Page) =>
    page.evaluate(
      () => (window as unknown as { wakeLockCalls: string[] }).wakeLockCalls,
    );

  async function changeVisibility(page: Page, state: "hidden" | "visible") {
    await page.evaluate((state) => {
      Object.defineProperty(document, "visibilityState", {
        value: state,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  }

  test("is asked at the start and after coming back, until the game is left", async ({
    page,
  }) => {
    await replaceWakeLock(page, "works");
    await startGame(page);
    expect(await calls(page)).toEqual(["asked"]);

    await changeVisibility(page, "hidden");
    expect(await calls(page)).toEqual(["asked"]);
    await changeVisibility(page, "visible");
    expect(await calls(page)).toEqual(["asked", "asked"]);

    await leaveGame(page);
    expect(await calls(page)).toEqual(["asked", "asked", "released"]);
    await changeVisibility(page, "visible");
    expect(await calls(page)).toHaveLength(3);
  });

  test("may turn off once the game has ended, and stays on again after undo", async ({
    page,
  }) => {
    await replaceWakeLock(page, "works");
    await startGame(page);
    await endWith(page, "Draw");
    await expectResult(page, "The game ends in a draw", [
      [1, "Anna"],
      [1, "Marco"],
      [1, "Sara"],
      [1, "Luca"],
    ]);
    expect(await calls(page)).toEqual(["asked", "released"]);
    await changeVisibility(page, "visible");
    expect(await calls(page)).toHaveLength(2);

    await button(page, "Undo").tap();
    await expectLife(page, "Anna", 40);
    expect(await calls(page)).toEqual(["asked", "released", "asked"]);
    await changeVisibility(page, "visible");
    expect(await calls(page)).toHaveLength(4);
  });

  for (const kind of ["refused", "missing"] as const) {
    test(`the game works without errors when it is ${kind}`, async ({
      page,
    }) => {
      const errors: Error[] = [];
      page.on("pageerror", (error) => errors.push(error));
      await replaceWakeLock(page, kind);
      await startGame(page);
      expect(await calls(page)).toEqual(kind === "refused" ? ["asked"] : []);

      await button(page, "Anna loses 1").tap();
      await expectLife(page, "Anna", 39);
      await changeVisibility(page, "visible");
      await leaveGame(page);
      expect(errors).toEqual([]);
    });
  }
});

test("long names and long numbers fit without scrolling", async ({ page }) => {
  // The widest letters, without a space where the line could break.
  const names = SIX.map((name) => name.padEnd(30, "W"));
  await startGame(page, names, 9999);
  // Too many taps for a test, so they are made inside the page.
  await button(page, `${names[0]} loses 1`).evaluate((minus: HTMLElement) => {
    for (let i = 0; i < 9999 + 999; i++) minus.click();
  });
  await expectLife(page, names[0], -999);
  await expectLife(page, names[5], 9999);

  const size = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  }));
  expect(size).toEqual({ width: 360, height: 640 });

  // The number itself is not cut off by the edge of its area.
  for (const name of names) {
    const outer = await area(page, name).boundingBox();
    const inner = await area(page, name).getByRole("status").boundingBox();
    if (!outer || !inner) throw new Error("Area or life is missing");
    expect(inner.y).toBeGreaterThanOrEqual(outer.y);
    expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);
  }
});

test("every button is large enough, also in landscape", async ({ page }) => {
  await startGame(page, SIX);
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 640, height: 360 },
  ]) {
    await page.setViewportSize(viewport);
    const buttons = await page.getByRole("button").all();
    expect(buttons).toHaveLength(21);
    for (const one of buttons) {
      const box = await one.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
  }
  // The last area is below the edge of the screen, and can be scrolled to.
  await button(page, "Paolo gains 1").tap();
  await expectLife(page, "Paolo", 41);
});

test("a game with the keyboard only", async ({ page }) => {
  await startGame(page);
  const { keyboard } = page;
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();

  await keyboard.press("Tab");
  await expect(button(page, "Anna loses 1")).toBeFocused();
  await keyboard.press("Enter");
  await keyboard.press("Space");
  await expectLife(page, "Anna", 38);
  await keyboard.press("Tab");
  await keyboard.press("Tab");
  await expect(marks(page, "Anna")).toBeFocused();
  await keyboard.press("Tab");
  await keyboard.press("Tab");
  await expect(button(page, "Marco gains 1")).toBeFocused();
  await keyboard.press("Enter");
  await expectLife(page, "Marco", 41);

  await keyboard.press("Tab");
  await keyboard.press("Tab");
  await expect(button(page, "Undo")).toBeFocused();
  await keyboard.press("Enter");
  await expect(page.getByText("Undone: Marco gains 1")).toBeVisible();

  await keyboard.press("Tab");
  await keyboard.press("Enter");
  await expect(page.getByRole("listitem")).toHaveText([
    "Anna loses 2, now at 38",
  ]);
  await expect(button(page, "Close")).toBeFocused();
  await keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, "History")).toBeFocused();

  await keyboard.press("Tab");
  await keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, "End game")).toBeFocused();

  // Past the four players and "Draw".
  await keyboard.press("Enter");
  for (let i = 0; i < 6; i++) await keyboard.press("Tab");
  await expect(button(page, "Leave without a result")).toBeFocused();
  await keyboard.press("Enter");
  await keyboard.press("Tab");
  await expect(button(page, "Yes, leave")).toBeFocused();
  await keyboard.press("Enter");
  await expectNames(page, FOUR);
});

test("pulling the page down does not reload it, on both screens", async ({
  page,
}) => {
  // The gesture belongs to the browser around the page, which tests cannot
  // reach. So this checks the style that switches it off.
  const pullingDown = () =>
    page.evaluate(
      () => getComputedStyle(document.documentElement).overscrollBehaviorY,
    );
  await page.goto("/");
  await expect(button(page, "Start game")).toBeVisible();
  expect(await pullingDown()).toBe("none");

  await startGame(page);
  expect(await pullingDown()).toBe("none");
});

test.describe("every button of the game screen", () => {
  test("works while another finger is on the screen", async ({ page }) => {
    await startGame(page);
    const fingers = await useFingers(page);
    const resting = await fingerOn(page, "Luca gains 1", 1);
    /** Taps a button while the first finger stays where it is. */
    async function tapBesides(name: string) {
      const second = await fingerOn(page, name, 2);
      await fingers.down(resting, second);
      await fingers.up(second);
    }

    await fingers.down(resting);
    await tapBesides("Anna loses 1");
    await expectLife(page, "Anna", 39);
    await tapBesides("Undo");
    await expect(page.getByText("Undone: Anna loses 1")).toBeVisible();
    await expectLife(page, "Anna", 40);

    await tapBesides("History");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAccessibleName("History");
    await lookAtPage(page);
    await tapBesides("Close");
    await expect(dialog).toHaveCount(0);
    await lookAtPage(page);
    await tapBesides("End game");
    await expect(dialog).toHaveAccessibleName("End game");
    await lookAtPage(page);
    await tapBesides("Leave without a result");
    await expect(dialog).toHaveAccessibleName("Leave this game?");
    await lookAtPage(page);
    await tapBesides("No, keep playing");
    await expect(dialog).toHaveCount(0);
  });

  test("counts one tap of a pen once, also without touch events", async ({
    page,
  }) => {
    await startGame(page);
    const touchEvents = await page.evaluateHandle(() => {
      const seen: string[] = [];
      for (const type of ["touchstart", "touchend", "click"]) {
        window.addEventListener(type, () => seen.push(type), true);
      }
      return seen;
    });
    const client = await page.context().newCDPSession(page);
    async function tapWithPen(name: string) {
      const place = await middleOf(page, name);
      for (const type of ["mousePressed", "mouseReleased"] as const) {
        await client.send("Input.dispatchMouseEvent", {
          type,
          ...place,
          button: "left",
          clickCount: 1,
          pointerType: "pen",
        });
      }
    }

    await tapWithPen("Anna loses 1");
    await expectLife(page, "Anna", 39);
    await tapWithPen("Anna loses 1");
    await expectLife(page, "Anna", 38);
    await tapWithPen("Marco gains 1");
    await tapWithPen("Undo");
    await expectLife(page, "Marco", 40);
    await expectLife(page, "Anna", 38);
    // The pen did send the second event that must not count.
    expect(await touchEvents.jsonValue()).toEqual(Array(4).fill("click"));
  });

  test("ignores a finger that slides", async ({ page }) => {
    await startGame(page);
    const fingers = await useFingers(page);
    const finger = await fingerOn(page, "Anna loses 1", 1);
    await fingers.down(finger);
    for (const moved of [10, 20, 30]) {
      await fingers.move({ ...finger, y: finger.y + moved });
    }
    await fingers.up();
    await button(page, "Marco loses 1").tap();
    await expectLife(page, "Marco", 39);
    await expectLife(page, "Anna", 40);
  });
});
