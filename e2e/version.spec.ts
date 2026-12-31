import { expect, test, type Page } from "@playwright/test";
import { readAbout } from "./offlineSite";
import {
  expectAllFits,
  expectListPage,
  openDetails,
  openPastGames,
  savedGame,
  title,
  win,
} from "./pastGamesPage";
import { expectReleaseNotes, openReleaseNotes } from "./releaseNotesPage";
import { putRecords, readDatabaseWithMarks } from "./savedGames";
import {
  button,
  commanderField,
  expectGoesFirst,
  expectNames,
  expectStarted,
  fillPlayers,
  lifeField,
  lookAtPage,
} from "./setupPage";

const FOUR = ["Anna", "Marco", "Sara", "Luca"];

async function versionButton(page: Page) {
  return button(page, `Version ${(await readAbout(1)).number}`);
}

function setupHeading(page: Page) {
  return page.getByRole("heading", { name: "New game", exact: true });
}

test("the version opens the notes, and every way back leads to the form", async ({
  page,
}) => {
  const about = await readAbout(1);
  await page.goto("about:blank");
  await page.goto("/");
  await putRecords(page, [savedGame("won", { events: [win(2)] })]);
  const address = page.url();
  await fillPlayers(page, ["Sara", "Luca", "Giulia"]);
  await lifeField(page).fill("2x");
  await button(page, "Player 3 goes first").tap();
  const expectForm = async () => {
    await expect(setupHeading(page)).toBeFocused();
    await expectNames(page, ["Sara", "Luca", "Giulia", ""]);
    await expect(lifeField(page)).toHaveValue("2x");
    await expectGoesFirst(page, 3);
    await lookAtPage(page);
  };
  const saved = await readDatabaseWithMarks(page);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await openReleaseNotes(page, about);
  await expect(title(page)).toBeFocused();
  await expectReleaseNotes(page, about);
  expect(page.url()).toBe(address);
  await page.goBack();
  await expectForm();
  await page.goForward();
  await expect(title(page)).toHaveText("Release notes");
  await lookAtPage(page);
  await button(page, "Back").tap();
  await expectForm();
  expect(requests).toEqual([]);
  expect(await readDatabaseWithMarks(page)).toEqual(saved);

  // The other pages with a step of their own.
  await openPastGames(page);
  await openDetails(page, "Marco won", "Marco won");
  await page.goBack();
  await expectListPage(page);
  await page.goBack();
  await expectForm();
  await button(page, "Statistics").tap();
  await expect(title(page)).toHaveText("Statistics");
  await lookAtPage(page);
  await page.goBack();
  await expectForm();
  await openReleaseNotes(page, about);

  // No step is left over: the next one back leaves the app.
  await page.reload();
  await expect(button(page, "Start game")).toBeVisible();
  await lookAtPage(page);
  await page.goBack();
  expect(page.url()).toBe("about:blank");
});

test("a second tap right after 'Start game' does not open the notes", async ({
  page,
}) => {
  await page.goto("/");
  await fillPlayers(page, FOUR);
  await commanderField(page, 4).fill("");
  const version = await versionButton(page);
  const middleOf = async (name: string) => {
    const box = (await button(page, name).boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  const versionName = (await version.textContent())!;

  // Twice on the same spot, and then with a second tap that lands on the version, wherever
  // the first one has moved it.
  for (const second of ["Start game", versionName]) {
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect(version).toBeInViewport({ ratio: 1 });
    const start = await middleOf("Start game");
    await page.touchscreen.tap(...start);
    const spot = second === versionName ? await middleOf(second) : start;
    await page.touchscreen.tap(...spot);
    await lookAtPage(page);
    await expect(commanderField(page, 4)).toBeFocused();
    await expect(title(page)).toHaveText("komanda");
  }

  // When the game starts, the tap lands where the button was.
  await commanderField(page, 4).fill("Commander of Luca");
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const spot = await middleOf(versionName);
  await button(page, "Start game").tap();
  await page.touchscreen.tap(...spot);
  await lookAtPage(page);
  await expectStarted(page, FOUR);
});

test("everything fits at 360x640, also with larger text", async ({ page }) => {
  await page.goto("/");
  const version = await versionButton(page);
  // Below the note, and the last thing on the page.
  expect(
    await version.evaluate(
      (button) =>
        button === button.parentElement!.lastElementChild &&
        button.previousElementSibling!.matches(".unofficial"),
    ),
  ).toBe(true);
  const box = (await version.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);

  await openReleaseNotes(page, await readAbout(1));
  await expectAllFits(page);
  await page.evaluate(() => {
    // All sizes are read before the first one changes, because they are inherited.
    const texts = [...document.querySelectorAll<HTMLElement>("main *")];
    const sizes = texts.map((text) =>
      parseFloat(getComputedStyle(text).fontSize),
    );
    texts.forEach((text, index) => {
      text.style.fontSize = `${sizes[index] * 1.5}px`;
    });
  });
  await expectAllFits(page);
  // The last words are a paragraph, which the check above does not look at.
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const last = (await page.locator("main section").last().boundingBox())!;
  const back = (await button(page, "Back").boundingBox())!;
  expect(last.y + last.height).toBeLessThan(back.y);
});

test("the keyboard only: open, read to the end, and go back", async ({
  page,
}) => {
  await page.goto("/");
  const { keyboard } = page;
  await page.getByRole("link", { name: "Fan Content Policy" }).focus();
  await keyboard.press("Tab");
  await expect(await versionButton(page)).toBeFocused();
  await keyboard.press("Enter");
  await expect(title(page)).toHaveText("Release notes");
  await expect(title(page)).toBeFocused();
  const last = page.locator("main section").last().locator("p, li").last();
  await expect(last).not.toBeInViewport();
  await keyboard.press("End");
  await expect(last).toBeInViewport({ ratio: 1 });
  await keyboard.press("Tab");
  await expect(button(page, "Back")).toBeFocused();
  await keyboard.press("Enter");
  await expect(setupHeading(page)).toBeFocused();
});
