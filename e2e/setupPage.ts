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

/**
 * Chooses who goes first. With the keyboard, because the app never ignores keys: the
 * tests call this also right after the page has changed.
 */
export async function chooseFirst(page: Page, player = 1) {
  const choice = button(page, `Player ${player} goes first`);
  await choice.press("Enter");
  await expect(choice).toHaveAttribute("aria-pressed", "true");
}

/**
 * Fills in everything that a game needs: the players in this order, with commanders
 * named after them, and player 1 as the one who goes first.
 */
export async function fillPlayers(page: Page, names: string[]) {
  await chooseFirst(page);
  await fillNames(page, names);
}

/** The same, but without choosing who goes first. */
export async function fillNames(page: Page, names: string[]) {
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

/** Checks that nobody is chosen to go first on the setup screen, and that it says so. */
export async function expectNobodyGoesFirst(page: Page) {
  await expect(page.getByRole("button", { name: /goes first$/ })).toHaveText(
    (await page.getByLabel(/^Name of player/).all()).map(() => "First?"),
  );
  await expect(page.getByRole("button", { pressed: true })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(
    "Nobody is chosen to go first yet",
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

/**
 * Checks the game screen after "Start game": every player in order, with their
 * life, and who goes first.
 */
export async function expectStarted(
  page: Page,
  names: string[],
  { life = 40, first = names[0] } = {},
) {
  await expect(
    page.getByRole("heading", { level: 1, name: "Game", exact: true }),
  ).toHaveCount(1);
  const areas = page.getByRole("region");
  await expect(areas).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    const area = areas.nth(index);
    await expect(area).toHaveAccessibleName(name);
    await expect(area.getByRole("status")).toHaveText(String(life));
    await expect(area.getByText("Goes first")).toHaveCount(
      name === first ? 1 : 0,
    );
  }
}

/** Leaves the game without a result, and says yes to the question. */
export async function leaveGame(page: Page) {
  await button(page, "End game").tap();
  await expect(button(page, "Leave without a result")).toBeVisible();
  await lookAtPage(page);
  await button(page, "Leave without a result").tap();
  await expect(button(page, "Yes, leave")).toBeVisible();
  await lookAtPage(page);
  await button(page, "Yes, leave").tap();
  await expect(button(page, "Start game")).toBeVisible();
}

/** The control that a tap on this spot presses. */
export function controlAt(page: Page, x: number, y: number) {
  return page.evaluate(
    ([x, y]) => {
      const control = document.elementFromPoint(x, y)?.closest("button");
      return control?.getAttribute("aria-label") ?? control?.textContent;
    },
    [x, y],
  );
}
