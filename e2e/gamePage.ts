import { expect, type Locator, type Page } from "@playwright/test";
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
  await expect(dialog(page).getByRole("listitem")).toHaveText(lines);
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

/** The button in an area that shows damage and poison, and opens the panel. */
export function marks(page: Page, name: string) {
  return page.getByRole("button", {
    name: new RegExp(`^Damage and poison of ${name}:`),
  });
}

/** Checks the highest damage from one commander and the poison, in the area. */
export async function expectMarks(
  page: Page,
  name: string,
  damage: number,
  poison: number,
) {
  await expect(marks(page, name)).toHaveText(`${damage} ${poison}`);
  await expect(marks(page, name)).toHaveAccessibleName(
    `Damage and poison of ${name}: at most ${damage} damage from one commander, ${poison} poison`,
  );
}

/** The panel or the question that is open. */
export function dialog(page: Page) {
  return page.getByRole("dialog");
}

export function inDialog(page: Page, name: string) {
  return dialog(page).getByRole("button", { name, exact: true });
}

export async function openPanel(page: Page, name: string) {
  await marks(page, name).tap();
  await expect(dialog(page)).toHaveAccessibleName(name);
  await lookAtPage(page);
}

export async function closePanel(page: Page) {
  await inDialog(page, "Back to the game").tap();
  await expect(inDialog(page, "Back to the game")).toHaveCount(0);
  await lookAtPage(page);
}

/** "+1" in the panel of a player, for the commander of an owner. */
export function plusDamage(page: Page, player: string, owner: string) {
  return inDialog(
    page,
    `1 damage to ${player} from Commander of ${owner} of ${owner}`,
  );
}

export async function expectDamage(page: Page, owner: string, damage: number) {
  await expect(
    dialog(page).getByLabel(`Damage from Commander of ${owner} of ${owner}`, {
      exact: true,
    }),
  ).toHaveText(String(damage));
}

export async function expectPoison(page: Page, poison: number) {
  await expect(dialog(page).getByLabel("Poison counters")).toHaveText(
    String(poison),
  );
}

export async function expectPanelLife(page: Page, name: string, life: number) {
  await expect(dialog(page).getByLabel(`Life of ${name}`)).toHaveText(
    String(life),
  );
}

/** Too many taps for a test to make one by one, so the page makes them. */
export async function pressTimes(target: Locator, times: number) {
  await target.evaluate((element: HTMLElement, times) => {
    for (let i = 0; i < times; i++) element.click();
  }, times);
}

/** Waits until the last taps have become an event, and a little longer. */
export async function waitForTaps(page: Page) {
  await page.waitForTimeout(1700);
}

/** Checks the question that is open, and waits until it can be answered. */
export async function expectQuestion(
  page: Page,
  name: string,
  reasons: string[],
) {
  await expect(dialog(page)).toHaveAccessibleName(`Is ${name} out?`);
  await expect(dialog(page).getByRole("listitem")).toHaveText(reasons);
  await lookAtPage(page);
}

/** Checks that nothing is asked, also not a moment later. */
export async function expectNoQuestion(page: Page) {
  await lookAtPage(page);
  await expect(dialog(page)).toHaveCount(0);
}

/** The same for the question about the last player in the game. */
export async function expectWinnerQuestion(page: Page, name: string) {
  await expect(dialog(page)).toHaveAccessibleName(`Did ${name} win?`);
  await lookAtPage(page);
}

export async function answer(
  page: Page,
  words: "Yes, out" | "Keep playing" | "Yes" | "Draw",
) {
  await inDialog(page, words).tap();
}

/** Checks whether the three buttons in the area of a player work. */
export async function expectInGame(page: Page, name: string, isIn: boolean) {
  for (const one of await area(page, name).getByRole("button").all()) {
    await expect(one).toBeEnabled({ enabled: isIn });
  }
}

/** Uses "Out" or "Concede" in the panel of a player. */
export async function takeOut(
  page: Page,
  name: string,
  how: "is out" | "concedes" = "is out",
) {
  await openPanel(page, name);
  await inDialog(page, `${name} ${how}`).tap();
  await expect(area(page, name)).toContainText(
    how === "is out" ? "Out" : "Conceded",
  );
  await lookAtPage(page);
}

export async function openEndGame(page: Page) {
  await button(page, "End game").tap();
  await expect(dialog(page)).toHaveAccessibleName("End game");
  await lookAtPage(page);
}

/** Ends the game from the panel, with "Anna won" or "Draw". */
export async function endWith(page: Page, words: string) {
  await openEndGame(page);
  await inDialog(page, words).tap();
}

export type Row = [place: number, name: string, out?: "Out" | "Conceded"];

/** Checks the result screen, and waits until its buttons can be used. */
export async function expectResult(page: Page, title: string, rows: Row[]) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.getByRole("region")).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("listitem")).toHaveText(
    rows.map(
      ([place, name, out = ""]) =>
        `Place ${place}${name}Commander of ${name}${out}`,
    ),
  );
  await lookAtPage(page);
}

/** Only on the result screen. */
export function noteField(page: Page) {
  return page.getByLabel("Note", { exact: true });
}

/** Undo on the result screen: back to the game, which says what was undone. */
export async function undoEnd(page: Page, undone: string) {
  await button(page, "Undo").tap();
  await expect(
    page.getByText(`Undone: ${undone}`, { exact: true }),
  ).toBeVisible();
  await lookAtPage(page);
}
