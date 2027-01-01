import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { chooseFile, copyFile, copyStatus, LOADED_ONE } from "./copiesPage";
import { endWith, SIX, startGame, tapTimes } from "./gamePage";
import {
  deleteGame,
  draw,
  lifeChange,
  openDetails,
  openPastGames,
  savedGame,
  title,
} from "./pastGamesPage";
import {
  holdReads,
  keepDatabaseBusy,
  makeSavingFail,
  openHelper,
  openWithoutGame,
  putRecords,
  readDatabaseWithMarks,
} from "./savedGames";
import {
  addPartner,
  button,
  chooseFirst,
  commanderField,
  expectNames,
  expectStarted,
  fillPlayers,
  leaveGame,
  lifeField,
  lookAtPage,
  nameField,
  secondCommanderField,
} from "./setupPage";

const TWO = ["Anna", "Marco"];

function list(page: Page) {
  return page.getByRole("listbox", { name: "Suggestions" });
}

function options(page: Page) {
  return list(page).getByRole("option");
}

function option(page: Page, name: string) {
  return list(page).getByRole("option", { name, exact: true });
}

/** Opens the app when these games are already in the database. */
async function openWith(page: Page, records: object[]) {
  await page.goto("/");
  await expect(button(page, "Start game")).toBeVisible();
  await putRecords(page, records);
  await page.reload();
  await expect(button(page, "Start game")).toBeVisible();
}

/** Checks the whole list of the field, in order. Without names there is no list. */
async function expectSuggested(field: Locator, names: string[]) {
  await field.focus();
  await expect(options(field.page())).toHaveText(names);
  await expect(field).toHaveAttribute(
    "aria-expanded",
    String(names.length > 0),
  );
}

async function boxOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("It is not on the page");
  return box;
}

test("the names of a game that was played are there for the next one, by tap and by keyboard", async ({
  page,
}) => {
  await startGame(page, TWO);
  await endWith(page, "Draw");
  await lookAtPage(page);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  await lookAtPage(page);

  // Without a reload.
  await nameField(page, 1).fill("");
  await expectSuggested(nameField(page, 1), ["Anna"]);
  await page.reload();
  await expect(button(page, "Start game")).toBeVisible();
  for (const player of [4, 3]) {
    await button(page, `Remove player ${player}`).tap();
  }

  // With a finger. The focus stays in the field, and the list goes away.
  await nameField(page, 1).tap();
  await expect(options(page)).toHaveText(TWO);
  await option(page, "Marco").tap();
  await expect(nameField(page, 1)).toHaveValue("Marco");
  await expect(nameField(page, 1)).toBeFocused();
  await expect(list(page)).toHaveCount(0);
  await lookAtPage(page);
  await commanderField(page, 1).tap();
  await option(page, "Commander of Marco").tap();
  await expect(commanderField(page, 1)).toHaveValue("Commander of Marco");

  // With the keys.
  const { keyboard } = page;
  await keyboard.press("Tab");
  await keyboard.press("Tab");
  await expect(nameField(page, 2)).toBeFocused();
  await expect(options(page)).toHaveText(["Anna"]);
  await keyboard.press("ArrowDown");
  await keyboard.press("Enter");
  await expect(nameField(page, 2)).toHaveValue("Anna");
  // With two players the button that removes one is off.
  for (let i = 0; i < 2; i++) await keyboard.press("Tab");
  await keyboard.type("ann");
  await expect(options(page)).toHaveText(["Commander of Anna"]);
  await keyboard.press("ArrowDown");
  await keyboard.press("Enter");

  await lookAtPage(page);
  await chooseFirst(page);
  await button(page, "Start game").tap();
  await expectStarted(page, ["Marco", "Anna"]);
  const { records } = await readDatabaseWithMarks(page);
  expect(records).toHaveLength(2);
});

test("the arrow keys go through the list, and a screen reader is told", async ({
  page,
}) => {
  await openWith(page, [
    savedGame("one", { names: ["Anna", "Marco", "Sara"] }),
  ]);
  const field = nameField(page, 1);
  const { keyboard } = page;
  const live = page.locator('[aria-live="polite"]').filter({ hasText: /./ });
  await expect(field).toHaveAttribute("role", "combobox");
  await expect(field).toHaveAttribute("aria-autocomplete", "list");
  await expect(field).toHaveAttribute("aria-expanded", "false");

  await expectSuggested(field, ["Anna", "Marco", "Sara"]);
  await expect(live).toHaveText("3 suggestions");
  const listId = await list(page).getAttribute("id");
  await expect(field).toHaveAttribute("aria-controls", listId!);

  async function expectChosen(name: string | undefined) {
    const chosen = list(page).getByRole("option", { selected: true });
    await expect(chosen).toHaveText(name === undefined ? [] : [name]);
    const id = name === undefined ? null : await chosen.getAttribute("id");
    expect(await field.getAttribute("aria-activedescendant")).toBe(id);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("");
  }
  await expectChosen(undefined);
  // Enter without a choice does nothing.
  await keyboard.press("Enter");
  await expectChosen(undefined);
  for (const [key, name] of [
    ["ArrowDown", "Anna"],
    ["ArrowDown", "Marco"],
    ["ArrowDown", "Sara"],
    ["ArrowDown", "Anna"],
    ["ArrowUp", "Sara"],
    ["ArrowUp", "Marco"],
  ]) {
    await keyboard.press(key);
    await expectChosen(name);
  }

  await keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(live).toHaveCount(0);
  await keyboard.press("Enter");
  await expect(field).toHaveValue("");
  await keyboard.press("ArrowUp");
  await expectChosen("Sara");

  // Leaving the field fills in nothing.
  await keyboard.press("Tab");
  await expect(list(page)).toHaveCount(0);
  await expect(field).toHaveValue("");
  // Typing takes the choice back.
  await field.focus();
  await keyboard.press("ArrowDown");
  await keyboard.type("m");
  await expect(options(page)).toHaveText(["Marco"]);
  await expect(list(page).getByRole("option", { selected: true })).toHaveCount(
    0,
  );
  await keyboard.press("Enter");
  await expect(field).toHaveValue("m");
  await expect(live).toHaveText("1 suggestion");
});

test("the commanders of the player come first, and names in other fields are left out", async ({
  page,
}) => {
  await openWith(page, [
    savedGame("old", {
      daysAgo: 2,
      names: ["ANNA", "Marco"],
      commandersOf: (name) => (name === "ANNA" ? ["Zur", "José"] : ["Krenko"]),
    }),
    savedGame("new", {
      names: ["Sara", "Marco"],
      commandersOf: (name) => (name === "Sara" ? ["Kaalia"] : ["Edgar"]),
    }),
  ]);
  await expectSuggested(nameField(page, 1), ["Sara", "Marco", "ANNA"]);
  await nameField(page, 1).fill("anna");
  await expectSuggested(nameField(page, 2), ["Sara", "Marco"]);
  await nameField(page, 2).fill("Marco");
  await expectSuggested(nameField(page, 3), ["Sara"]);

  const others = ["Kaalia", "Edgar", "Krenko"];
  await expectSuggested(commanderField(page, 1), ["Zur", "José", ...others]);
  await expectSuggested(commanderField(page, 2), [
    "Edgar",
    "Krenko",
    "Kaalia",
    "Zur",
    "José",
  ]);
  await expectSuggested(commanderField(page, 3), [
    "Kaalia",
    "Edgar",
    "Zur",
    "José",
    "Krenko",
  ]);
  await commanderField(page, 1).fill("jose");
  await expectSuggested(commanderField(page, 1), ["José"]);

  await addPartner(page, 1).tap();
  await expectSuggested(secondCommanderField(page, 1), [
    "Zur",
    "José",
    ...others,
  ]);
  await commanderField(page, 1).fill("José");
  await expectSuggested(secondCommanderField(page, 1), ["Zur", ...others]);
  // Another player can use the same one.
  await commanderField(page, 2).fill("j");
  await expectSuggested(commanderField(page, 2), ["José"]);
});

test("the names of a deleted game are gone, and those of a loaded one are there", async ({
  page,
}) => {
  const older = savedGame("older", { daysAgo: 1, names: ["Marco", "Luca"] });
  await openWith(page, [
    older,
    // A game that cannot be read has no names.
    { ...savedGame("bad", { names: ["Nobody", "Luca"] }), putAside: 1 },
    savedGame("newer", { names: ["Anna", "Marco"] }),
  ]);
  await expectSuggested(nameField(page, 1), ["Anna", "Marco", "Luca"]);

  await openPastGames(page);
  await openDetails(page, "Anna", "Not finished");
  await deleteGame(page);
  await expect(title(page)).toHaveText("Past games");
  await lookAtPage(page);
  await button(page, "Back").tap();
  await expectSuggested(nameField(page, 1), ["Marco", "Luca"]);

  await lookAtPage(page);
  await openPastGames(page);
  const copy = savedGame("copy", {
    names: ["Giulia", "Paolo"],
    events: [draw],
  });
  await chooseFile(page, copyFile([copy]));
  await expect(copyStatus(page)).toHaveText(LOADED_ONE);
  await button(page, "Back").tap();
  await expectSuggested(nameField(page, 1), [
    "Giulia",
    "Paolo",
    "Marco",
    "Luca",
  ]);
});

test("the names of a game that was left without a result are gone", async ({
  page,
}) => {
  await startGame(page, TWO);
  await leaveGame(page);
  await expectNames(page, TWO);
  await expect
    .poll(async () => (await readDatabaseWithMarks(page)).records)
    .toEqual([]);
  await nameField(page, 1).fill("");
  await expect(list(page)).toHaveCount(0);
  await lookAtPage(page);
  await expect(list(page)).toHaveCount(0);
});

test("a game that is saved only after people left it counts too", async ({
  page,
}) => {
  await page.goto("/");
  await makeSavingFail(page, true);
  await fillPlayers(page, SIX.slice(0, 4));
  await button(page, "Start game").tap();
  await lookAtPage(page);
  await endWith(page, "Draw");
  await expect(page.getByRole("alert")).toBeVisible();
  await lookAtPage(page);
  // From here on the last try, after "New game", works.
  await makeSavingFail(page, false);
  await button(page, "New game").tap();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await nameField(page, 1).fill("");
  await expectSuggested(nameField(page, 1), ["Anna"]);
});

test("when the device answers again, the names are loaded without a reload", async ({
  page,
}) => {
  await page.clock.install();
  await startGame(page, TWO);
  const release = await keepDatabaseBusy(await openHelper(page));
  await page.bringToFront();
  await endWith(page, "Draw");
  await lookAtPage(page);
  await button(page, "New game").tap();
  await expectNames(page, TWO);
  // Now both the saving and the loading of the names have taken too long.
  await page.clock.runFor(6000);
  await expect(page.getByRole("alert")).toBeVisible();
  await lookAtPage(page);
  await nameField(page, 1).fill("");
  await expect(list(page)).toHaveCount(0);

  await release();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expectSuggested(nameField(page, 1), ["Anna"]);
});

for (const kind of ["fail", "never answer"] as const) {
  test(`when the games ${kind}, nothing is suggested and a game starts`, async ({
    page,
  }) => {
    await page.clock.install();
    await openWith(page, [savedGame("one", { names: ["Sara", "Luca"] })]);
    await expectSuggested(nameField(page, 1), ["Sara", "Luca"]);

    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await page.addInitScript((kind) => {
      IDBObjectStore.prototype.getAll = () => {
        Object.assign(window, { wasAsked: true });
        if (kind === "fail") throw new DOMException("Broken", "UnknownError");
        return {} as IDBRequest<unknown[]>;
      };
    }, kind);
    await page.reload();
    await expect(button(page, "Start game")).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => "wasAsked" in window))
      .toBe(true);
    for (const ms of [0, 6000]) {
      await page.clock.runFor(ms);
      await nameField(page, 1).tap();
      await expect(list(page)).toHaveCount(0);
      await expect(page.getByRole("alert")).toHaveCount(0);
      if (ms === 0) await fillPlayers(page, SIX.slice(0, 4));
    }
    await button(page, "Start game").tap();
    await expectStarted(page, SIX.slice(0, 4));
    const helper = await openHelper(page);
    await expect
      .poll(async () => (await readDatabaseWithMarks(helper)).records.length)
      .toBe(2);
    expect(errors).toEqual([]);
  });
}

test("looking for names writes nothing, and takes no game from another tab", async ({
  page,
}) => {
  await startGame(page, TWO);
  await tapTimes(page, "Anna loses 1", 1);
  const other = await openWithoutGame(page.context());
  const before = await readDatabaseWithMarks(page);
  await other.evaluate(() => {
    const modes: unknown[] = [];
    Object.assign(window, { modes });
    const databases = IDBDatabase.prototype;
    const { transaction } = databases;
    databases.transaction = function (stores, mode) {
      modes.push(mode);
      return transaction.call(this, stores, mode);
    };
  });
  await openPastGames(other);
  await button(other, "Back").tap();
  await expectSuggested(nameField(other, 1), TWO);
  await lookAtPage(other);
  const modes = await other.evaluate(
    () => (window as unknown as { modes: string[] }).modes,
  );
  // The list of past games and the suggestions.
  expect(modes).toEqual(["readonly", "readonly"]);
  expect(await readDatabaseWithMarks(page)).toEqual(before);
  await tapTimes(page, "Anna loses 1", 1);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

/** Enough for several reads. Each game has a player of its own. */
const thirty = Array.from({ length: 30 }, (_, index) =>
  savedGame(`game-${index}`, {
    names: [`Anna ${index}`, "Marco"],
    daysAgo: index + 1,
  }),
);

/** How many events each saved game has in which Zoe is the first player. */
async function eventsOfZoe(page: Page) {
  const { records } = await readDatabaseWithMarks(page);
  return records
    .filter(({ game }) => game.players[0].name === "Zoe")
    .map(({ game }) => game.events.length);
}

test("a game that starts while names are looked for is saved, also if the page is closed at once", async ({
  page,
}) => {
  await openWith(page, thirty);
  const helper = await openHelper(page);
  const app = await page.context().newPage();
  const reads = await holdReads(app);
  await app.goto("/");
  await fillPlayers(app, ["Zoe", "Ugo", "Ida", "Leo"]);
  await reads.expectReading();
  // Without the pause of a finger between the tap and closing the page.
  await app.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find(({ textContent }) => textContent === "Start game")!
      .click(),
  );
  await app.close();

  await expect.poll(() => eventsOfZoe(helper)).toEqual([0]);
});

test("a tap after the search was stopped does not wait for a new connection", async ({
  page,
}) => {
  await openWith(page, thirty);
  const helper = await openHelper(page);
  const app = await page.context().newPage();
  const reads = await holdReads(app);
  await app.goto("/");
  await fillPlayers(app, ["Zoe", "Ugo", "Ida", "Leo"]);
  await reads.expectReading();
  await button(app, "Start game").tap();
  await expectStarted(app, ["Zoe", "Ugo", "Ida", "Leo"]);
  await lookAtPage(app);
  // From here on a new connection never opens.
  await app.evaluate(() => {
    IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
  });
  await tapTimes(app, "Zoe loses 1", 1);
  await app.close();
  await expect.poll(() => eventsOfZoe(helper)).toEqual([1]);
});

test("a game in another tab waits for one short read, not for the whole search", async ({
  page,
}) => {
  await openWith(page, thirty);
  const helper = await openHelper(page);
  const other = await page.context().newPage();
  const reads = await holdReads(other);
  await other.goto("/");
  await reads.expectReading();

  await page.bringToFront();
  await fillPlayers(page, ["Zoe", "Ugo", "Ida", "Leo"]);
  await button(page, "Start game").tap();
  await expectStarted(page, ["Zoe", "Ugo", "Ida", "Leo"]);
  await lookAtPage(page);
  await tapTimes(page, "Zoe loses 1", 1);
  // The rest of the search is still to come, and does not end during this test.
  await reads.letEnd(1);
  await expect.poll(reads.countEnded).toBe(1);
  await page.close();

  await expect.poll(() => eventsOfZoe(helper)).toEqual([1]);
  await reads.expectReading();
  // The search goes on, and finds its names.
  await reads.letEnd(100);
  await other.bringToFront();
  await nameField(other, 1).fill("anna 29");
  await expectSuggested(nameField(other, 1), ["Anna 29"]);
});

test("after 'New game' every game is read once, also the one that just ended", async ({
  page,
}) => {
  await openWith(page, thirty);
  // Names that arrive while a field is open stop the taps for a moment.
  await nameField(page, 1).focus();
  await expect(list(page)).toBeVisible();
  await lookAtPage(page);
  await fillPlayers(page, ["Zoe", "Ugo", "Ida", "Leo"]);
  await button(page, "Start game").tap();
  await expectStarted(page, ["Zoe", "Ugo", "Ida", "Leo"]);
  await lookAtPage(page);
  await endWith(page, "Draw");
  await lookAtPage(page);
  await page.evaluate(() => {
    const names: string[] = [];
    Object.assign(window, { names });
    const stores = IDBObjectStore.prototype;
    const { getAll } = stores;
    stores.getAll = function (...query) {
      const request = getAll.apply(this, query);
      request.addEventListener("success", () => {
        const games = request.result as ReturnType<typeof savedGame>[];
        names.push(...games.map(({ game }) => game.players[0].name));
      });
      return request;
    };
  });
  await button(page, "New game").tap();
  await nameField(page, 1).fill("");
  await expectSuggested(nameField(page, 1), [
    "Zoe",
    "Anna 0",
    "Marco",
    "Anna 1",
    "Anna 2",
  ]);
  const names = await page.evaluate(
    () => (window as unknown as { names: string[] }).names,
  );
  expect(names.toSorted()).toEqual(
    ["Zoe", ...thirty.map(({ game }) => game.players[0].name)].toSorted(),
  );
});

const six = savedGame("six", {
  names: SIX,
  commandersOf: (name) => [`Commander of ${name}`, `Partner of ${name}`],
});

/** Where everything on the page is, without the list itself. */
function layout(page: Page) {
  return page.evaluate(() => ({
    scrollY,
    height: document.documentElement.scrollHeight,
    boxes: [...document.querySelectorAll("button, input, h3")].map((part) => {
      const { x, y, width, height } = part.getBoundingClientRect();
      return [x, y, width, height];
    }),
  }));
}

test("the page does not move when the list opens and closes, on every card", async ({
  page,
}) => {
  await openWith(page, [six]);
  for (const player of [1, 6]) {
    if (player === 6) {
      for (let i = 0; i < 2; i++) await button(page, "+ Add player").tap();
    }
    await addPartner(page, player).tap();
    for (const field of [
      nameField(page, player),
      commanderField(page, player),
      secondCommanderField(page, player),
    ]) {
      // To the end of the page, where a longer page would be noticed.
      if (player === 6) await page.evaluate(() => scrollTo(0, 10_000));
      const before = await layout(page);
      await field.tap();
      await expect(options(page)).toHaveCount(5);
      expect(await layout(page)).toEqual(before);

      // The whole list is on the screen, and does not cover the field.
      const { y, height } = await boxOf(list(page));
      const own = await boxOf(field);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y + height).toBeLessThanOrEqual(640);
      expect(y >= own.y + own.height || y + height <= own.y).toBe(true);

      await page.keyboard.press("Escape");
      await expect(list(page)).toHaveCount(0);
      expect(await layout(page)).toEqual(before);
      await field.tap();
      await options(page).last().tap();
      await expect(field).not.toHaveValue("");
      expect(await layout(page)).toEqual(before);
      await lookAtPage(page);
    }
  }
});

test("a tap on a suggestion presses nothing behind it, also a double tap", async ({
  page,
}) => {
  await openWith(page, [six]);
  await nameField(page, 2).fill("Someone");
  // "x" of player 2, which is behind the list of player 1.
  const { x, y, width, height } = await boxOf(button(page, "Remove player 2"));
  const spot = [x + width / 2, y + height / 2] as const;
  await nameField(page, 1).tap();
  await expect(list(page)).toBeVisible();
  await page.touchscreen.tap(...spot);
  await expect(nameField(page, 1)).not.toHaveValue("");
  await expect(list(page)).toHaveCount(0);
  await page.touchscreen.tap(...spot);
  await lookAtPage(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(nameField(page, 1)).toBeFocused();

  // Later the same spot works again.
  await page.touchscreen.tap(...spot);
  await expect(page.getByRole("dialog")).toHaveAccessibleName(
    "Remove Someone?",
  );
});

test("a list that opens late takes no tap that was meant for the page", async ({
  page,
}) => {
  await openWith(page, [six]);
  await openPastGames(page);
  await expect(page.getByRole("listitem")).toHaveCount(1);
  const release = await keepDatabaseBusy(await openHelper(page));
  await page.bringToFront();
  await button(page, "Back").tap();
  await expect(button(page, "Start game")).toBeVisible();
  await lookAtPage(page);
  // People go on without the names.
  await nameField(page, 1).tap();
  await expect(list(page)).toHaveCount(0);
  const { x, y } = await boxOf(commanderField(page, 1));

  await release();
  await expect(list(page)).toBeVisible();
  await page.touchscreen.tap(x + 20, y + 20);
  await expect(nameField(page, 1)).toHaveValue("");
  await lookAtPage(page);
  await page.touchscreen.tap(x + 20, y + 20);
  await expect(nameField(page, 1)).toHaveValue("Anna");
});

test("the list stays in the part of the screen that the keyboard leaves free", async ({
  page,
}) => {
  // Chromium has no keyboard in a test, so this stands in for what a phone reports.
  await page.addInitScript(() => {
    const view = Object.assign(new EventTarget(), {
      offsetTop: 0,
      height: 640,
    });
    Object.defineProperty(window, "visualViewport", { value: view });
  });
  await openWith(page, [six]);
  await page.evaluate(() => scrollTo(0, 10_000));
  async function setKeyboard(height: number) {
    await page.evaluate((height) => {
      Object.assign(window.visualViewport!, { height });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    }, height);
  }
  await setKeyboard(640);
  for (const field of [nameField(page, 4), commanderField(page, 4)]) {
    await field.tap();
    await expect(options(page)).toHaveCount(5);
    const own = await boxOf(field);
    // The keyboard comes up to just below the field.
    const free = own.y + own.height + 10;
    await setKeyboard(free);
    const box = await boxOf(list(page));
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(own.y);

    // So little room that the list has to scroll. The arrows bring each name in sight.
    await page.evaluate((top) => {
      Object.assign(window.visualViewport!, { offsetTop: top, height: 160 });
      window.visualViewport!.dispatchEvent(new Event("scroll"));
    }, own.y - 100);
    const small = await boxOf(list(page));
    expect(small.height).toBeLessThanOrEqual(100);
    expect(small.y).toBeGreaterThanOrEqual(own.y - 100);
    const before = await layout(page);
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("ArrowDown");
      const chosen = await boxOf(
        list(page).getByRole("option", { selected: true }),
      );
      expect(chosen.y).toBeGreaterThanOrEqual(small.y - 1);
      expect(chosen.y + chosen.height).toBeLessThanOrEqual(
        small.y + small.height + 1,
      );
    }
    expect(await layout(page)).toEqual(before);
    await page.evaluate(() =>
      Object.assign(window.visualViewport!, { offsetTop: 0 }),
    );
    await setKeyboard(640);
    await page.keyboard.press("Escape");
  }
});

test("6 players, two commanders and long names: the suggestions fit", async ({
  page,
}) => {
  // The widest letters, without a space where the line could break.
  const names = SIX.map((name) => name.padEnd(30, "W"));
  await openWith(page, [
    savedGame("long", {
      names,
      commandersOf: (name) => [name.replaceAll("W", "M"), `2${name.slice(1)}`],
    }),
  ]);
  for (let i = 0; i < 2; i++) await button(page, "+ Add player").tap();
  for (const player of [1, 2, 3, 4, 5, 6]) await addPartner(page, player).tap();
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 640, height: 360 },
  ]) {
    await page.setViewportSize(viewport);
    for (const field of await page.getByRole("combobox").all()) {
      await field.focus();
      await expect(options(page)).toHaveCount(5);
      const sizes = await list(page).evaluate((list) => {
        const { left, right, top, bottom } = list.getBoundingClientRect();
        const parts = [list, ...list.children];
        return {
          isOnScreen:
            left >= 0 &&
            right <= innerWidth &&
            top >= 0 &&
            bottom <= innerHeight,
          isCut: parts.some((part) => part.scrollWidth > part.clientWidth),
          lowest: Math.min(
            ...[...list.children].map((o) => o.getBoundingClientRect().height),
          ),
          width: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(sizes.lowest).toBeGreaterThanOrEqual(44);
      expect(sizes).toMatchObject({ isOnScreen: true, isCut: false, width: 0 });
    }
  }
});

test("300 games of 300 events: typing is never held up while they load", async ({
  page,
}) => {
  const events = Array.from({ length: 299 }, (_, index) =>
    lifeChange((index % 6) + 1, -1),
  );
  await openWith(
    page,
    Array.from({ length: 300 }, (_, index) =>
      savedGame(`game-${index}`, {
        names: SIX.map((name) => `${name} ${index}`),
        daysAgo: index,
        life: 400,
        events: [...events, draw],
      }),
    ),
  );
  const client = await page.context().newCDPSession(page);
  // As in past.spec.ts: the time with 6 is measured by hand.
  await client.send("Emulation.setCPUThrottlingRate", { rate: 2 });
  await page.reload();
  await nameField(page, 1).focus();
  // From each key to the moment when the page has been drawn with it.
  await page.evaluate(() => {
    const times: number[] = [];
    Object.assign(window, { times });
    document.addEventListener("keydown", ({ timeStamp }) =>
      requestAnimationFrame(() =>
        setTimeout(() => times.push(performance.now() - timeStamp)),
      ),
    );
  });
  // Until the suggestions are there, and a little longer.
  let keys = 0;
  for (let more = 5; more > 0; keys++) {
    await page.keyboard.press(keys % 2 === 0 ? "a" : "Backspace");
    if (await list(page).isVisible()) more--;
  }
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { times: number[] }).times.length,
      ),
    )
    .toBe(keys);
  const slowest = await page.evaluate(() =>
    Math.max(...(window as unknown as { times: number[] }).times),
  );
  expect(slowest).toBeLessThan(300);
  await nameField(page, 1).fill("anna 29");
  await expectSuggested(nameField(page, 1), [
    "Anna 29",
    "Anna 290",
    "Anna 291",
    "Anna 292",
    "Anna 293",
  ]);
});

test("a form that was not touched gets nothing filled in", async ({ page }) => {
  await openWith(page, [six]);
  await expectSuggested(nameField(page, 1), SIX.slice(0, 5));
  await lifeField(page).tap();
  await expect(list(page)).toHaveCount(0);
  await expectNames(page, ["", "", "", ""]);
  // Any other name can still be typed.
  await fillPlayers(page, ["Zoe", "Ugo", "Ida", "Leo"]);
  await button(page, "Start game").tap();
  await expectStarted(page, ["Zoe", "Ugo", "Ida", "Leo"]);
});
