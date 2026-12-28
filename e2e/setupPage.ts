import { expect, type Page } from "@playwright/test";

/** What the tests type and read on the setup screen, by what people see. */

export function nameField(page: Page, player: number) {
  return page.getByLabel(`Name of player ${player}`, { exact: true });
}

export function commanderField(page: Page, player: number) {
  return page.getByLabel(`Commander of player ${player}`, { exact: true });
}

export function secondCommanderField(page: Page, player: number) {
  return page.getByLabel(`Second commander of player ${player}`, {
    exact: true,
  });
}

export function lifeField(page: Page) {
  return page.getByLabel("Starting life", { exact: true });
}

export function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

export function addPartner(page: Page, player: number) {
  return button(page, `Add partner: second commander of player ${player}`);
}

export function removePartner(page: Page, player: number) {
  return button(page, `Remove partner: second commander of player ${player}`);
}

/** Taps "x" for a player who has something typed, and says yes. */
export async function removeFilledPlayer(page: Page, player: number) {
  await button(page, `Remove player ${player}`).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  await lookAtPage(page);
  await button(page, "Yes, remove").tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await lookAtPage(page);
}

/** Fills in the players in this order. Their commanders are named after them. */
export async function fillPlayers(page: Page, names: string[]) {
  for (const [index, name] of names.entries()) {
    await nameField(page, index + 1).fill(name);
    await commanderField(page, index + 1).fill(`Commander of ${name}`);
  }
}

export async function expectNames(page: Page, names: string[]) {
  await expect(page.getByLabel(/^Name of player/)).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(nameField(page, index + 1)).toHaveValue(name);
    await expect(commanderField(page, index + 1)).toHaveValue(
      name && `Commander of ${name}`,
    );
  }
}

/** Checks that this player goes first on the setup screen, and nobody else. */
export async function expectGoesFirst(page: Page, player: number) {
  const pressed = page.getByRole("button", { pressed: true });
  await expect(pressed).toHaveCount(1);
  await expect(pressed).toHaveAccessibleName(`Player ${player} goes first`);
  await expect(pressed).toHaveText("Goes first");
  await expect(page.getByRole("status")).toHaveText(
    `Player ${player} goes first`,
  );
}

/**
 * Waits like someone who looks at the page before the next tap. The app ignores
 * taps for half a second after it jumps to a problem or changes page. Call this
 * after checking that the jump or the change has happened.
 */
export async function lookAtPage(page: Page) {
  await page.waitForTimeout(500);
}

/** Checks the page after "Start game": every line, in order, and no others. */
export async function expectStarted(page: Page, lines: string[]) {
  await expect(
    page.getByRole("heading", { level: 1, name: "Game started" }),
  ).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText(lines);
}
