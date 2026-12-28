import { expect, type Page } from "@playwright/test";
import {
  button,
  expectStarted,
  fillPlayers,
  lifeField,
  lookAtPage,
} from "./setupPage";

/** What the tests do and read on the game screen, by what people see. */

export const FOUR = ["Anna", "Marco", "Sara", "Luca"];
export const SIX = [...FOUR, "Giulia", "Paolo"];

/** Goes from the empty form to the game screen, and waits until taps count. */
export async function startGame(page: Page, names = FOUR, life = 40) {
  await page.goto("/");
  for (let i = 4; i < names.length; i++) {
    await button(page, "+ Add player").tap();
  }
  for (let i = 4; i > names.length; i--) {
    await button(page, `Remove player ${i}`).tap();
  }
  await fillPlayers(page, names);
  await lifeField(page).fill(String(life));
  await button(page, "Start game").tap();
  await expectStarted(page, names, { life });
  await lookAtPage(page);
}

export function area(page: Page, name: string) {
  return page.getByRole("region", { name, exact: true });
}

export async function expectLife(page: Page, name: string, life: number) {
  await expect(area(page, name).getByRole("status")).toHaveText(String(life));
}

/** Checks the sum that is not in the history yet. "" when there is none. */
export async function expectWaiting(page: Page, name: string, sum: string) {
  await expect(area(page, name).locator(".waiting")).toHaveText(sum);
}

export async function tapTimes(page: Page, name: string, times: number) {
  for (let i = 0; i < times; i++) await button(page, name).tap();
}

/** Opens the history, checks every line, and closes it again. */
export async function expectHistory(page: Page, lines: string[]) {
  await button(page, "History").tap();
  await expect(page.getByRole("dialog", { name: "History" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText(lines);
  await lookAtPage(page);
  await button(page, "Close").tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await lookAtPage(page);
}

export async function boxOf(page: Page, name: string) {
  const box = await button(page, name).boundingBox();
  if (!box) throw new Error(`'${name}' is not on the page`);
  return box;
}

export async function middleOf(page: Page, name: string) {
  const { x, y, width, height } = await boxOf(page, name);
  return { x: x + width / 2, y: y + height / 2 };
}

export interface Finger {
  id: number;
  x: number;
  y: number;
}

/**
 * Lets a test use several fingers at once. "down" and "move" list all the fingers
 * on the screen, and "up" only the ones that are lifted, or none to lift them all.
 */
export async function useFingers(page: Page) {
  const client = await page.context().newCDPSession(page);
  const send =
    (type: "touchStart" | "touchMove" | "touchEnd") =>
    (...touchPoints: Finger[]) =>
      client.send("Input.dispatchTouchEvent", { type, touchPoints });
  return {
    down: send("touchStart"),
    move: send("touchMove"),
    up: send("touchEnd"),
  };
}

export async function fingerOn(
  page: Page,
  name: string,
  id: number,
): Promise<Finger> {
  return { ...(await middleOf(page, name)), id };
}
