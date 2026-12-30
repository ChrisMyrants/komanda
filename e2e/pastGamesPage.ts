import { expect, type Page } from "@playwright/test";
import { putRecords } from "./savedGames";
import { button, lookAtPage } from "./setupPage";

/** What the tests do and read on the pages of the past games. */

/** 30 December 2026, 21:30 in Rome, which the tests set as the time zone. */
export const EVENING = Date.UTC(2026, 11, 30, 20, 30);
const DAY = 24 * 60 * 60 * 1000;

interface RecordOptions {
  names?: string[];
  /** Each player has these commanders. The default is "Commander of Anna". */
  commandersOf?: (name: string) => string[];
  /** 1 is the evening before EVENING, and so on. */
  daysAgo?: number;
  life?: number;
  events?: object[];
}

/**
 * A record as the app has written it since the first version that saves. It is written
 * out here, not made by the app: such records are on real phones and must stay readable.
 * The players have the IDs "p1", "p2" and so on, and their commanders "p1-c1".
 */
export function savedGame(
  id: string,
  {
    names = ["Anna", "Marco"],
    commandersOf = (name) => [`Commander of ${name}`],
    daysAgo = 0,
    life = 40,
    events = [],
  }: RecordOptions = {},
) {
  const startedAt = EVENING - daysAgo * DAY;
  return {
    id,
    version: 1,
    savedBy: "1-2-3-4",
    game: {
      id,
      startedAt,
      startingLife: life,
      players: names.map((name, index) => ({
        id: `p${index + 1}`,
        name,
        commanders: commandersOf(name).map((commander, number) => ({
          id: `p${index + 1}-c${number + 1}`,
          name: commander,
        })),
      })),
      firstPlayerId: "p1",
      events: events.map((event, index) => ({
        id: `e${index + 1}`,
        time: startedAt + (index + 1) * 60_000,
        ...event,
      })),
    },
    putAside: [],
    winnerPutAside: false,
  };
}

export const lifeChange = (player: number, amount: number) => ({
  type: "life-change",
  playerId: `p${player}`,
  amount,
});
export const out = (player: number) => ({
  type: "elimination",
  playerId: `p${player}`,
});
export const concession = (player: number) => ({
  type: "concession",
  playerId: `p${player}`,
});
export const win = (player: number) => ({
  type: "game-end",
  result: "win",
  winnerId: `p${player}`,
});
export const draw = { type: "game-end", result: "draw" };

/** Opens the app, puts these games in the database, and goes to the list. */
export async function openListWith(page: Page, records: object[]) {
  await page.goto("/");
  await expect(button(page, "Start game")).toBeVisible();
  await putRecords(page, records);
  await openPastGames(page);
}

export async function openPastGames(page: Page) {
  await button(page, "Past games").tap();
  await expectListPage(page);
}

export async function expectListPage(page: Page) {
  await expect(title(page)).toHaveText("Past games");
  await lookAtPage(page);
}

export function title(page: Page) {
  return page.getByRole("heading", { level: 1 });
}

/** Each line is the date, the result and the players, without a space between them. */
export async function expectList(page: Page, lines: string[]) {
  await expect(page.getByRole("listitem")).toHaveText(lines);
}

/** Opens the details of the game with this text in its line. */
export async function openDetails(page: Page, text: string, result: string) {
  await page.getByRole("listitem").filter({ hasText: text }).tap();
  await expect(title(page)).toHaveText(result);
  await lookAtPage(page);
}

export function history(page: Page) {
  return page.locator(".history").getByRole("listitem");
}

export function standings(page: Page) {
  return page.locator(".standings").getByRole("listitem");
}

export async function askToDelete(page: Page) {
  await button(page, "Delete game").tap();
  await expect(page.getByRole("dialog")).toHaveAccessibleName(
    "Delete this game?",
  );
  await lookAtPage(page);
}

export async function deleteGame(page: Page) {
  await askToDelete(page);
  await button(page, "Yes, delete").tap();
}

/**
 * No text is cut off, nothing scrolls sideways, every button is large enough, and the
 * end of the page is not hidden behind the buttons at the bottom.
 */
export async function expectAllFits(page: Page) {
  const problems = await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    const found: string[] = [];
    const root = document.querySelector("dialog") ?? document.body;
    for (const part of root.querySelectorAll("*")) {
      if (part.matches(".only-for-screen-readers, script")) continue;
      const { left, right, width, height } = part.getBoundingClientRect();
      const isInline = getComputedStyle(part).display === "inline";
      const isCut =
        left < 0 ||
        right > innerWidth ||
        (!isInline && part.scrollWidth > part.clientWidth + 1);
      const isSmall = part.matches("button") && (width < 44 || height < 44);
      if (isCut || isSmall) found.push(`${part.tagName} ${part.textContent}`);
    }
    const bottom = document.querySelector(".panel-bottom")!;
    const last = [...document.querySelectorAll("main li")].at(-1)!;
    const isHidden =
      last.getBoundingClientRect().bottom > bottom.getBoundingClientRect().top;
    if (isHidden) found.push("The last line is hidden");
    if (document.documentElement.scrollWidth > innerWidth) found.push("Wide");
    window.scrollTo(0, 0);
    return found;
  });
  expect(problems).toEqual([]);
}
