import { expect, test } from "vitest";
import { createGame } from "../game/createGame";
import {
  expectGame,
  sampleNewGame,
  samplePlayersWithTwoCommanders,
} from "../game/testGame";
import {
  addPlayer,
  chooseRandomFirstPlayer,
  createEmptyForm,
  createFormFromGame,
  lowerStartingLife,
  raiseStartingLife,
  readWholeNumber,
  removePlayer,
} from "./setupForm";

test("every player and commander gets its own ID", () => {
  const { players } = addPlayer(addPlayer(createEmptyForm()));
  const ids = players.flatMap(({ id, commanders }) => [id, commanders[0].id]);

  expect(new Set(ids).size).toBe(12);
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{32}$/);
});

test.each([
  ["40", 40],
  [" 40 ", 40],
  ["007", 7],
  ["0", 0],
])("reads '%s' as %d", (text, number) => {
  expect(readWholeNumber(text)).toBe(number);
});

test.each(["", " ", "-5", "20.5", "20,5", "1e3", "0x10", "forty", "4 0"])(
  "does not read '%s' as a whole number",
  (text) => {
    expect(readWholeNumber(text)).toBeNaN();
  },
);

test("the buttons change the life by 1, and never go below 1", () => {
  expect(raiseStartingLife("40")).toBe("41");
  expect(raiseStartingLife("0")).toBe("1");
  expect(lowerStartingLife("40")).toBe("39");
  expect(lowerStartingLife("2")).toBe("1");
  expect(lowerStartingLife("1")).toBeUndefined();
});

test("with text that is not a number, only the plus button works", () => {
  expect(raiseStartingLife("forty")).toBe("40");
  expect(lowerStartingLife("forty")).toBeUndefined();
});

test("the form after a game has the same players with new IDs", () => {
  const players = samplePlayersWithTwoCommanders(3);
  const game = expectGame(
    createGame(
      sampleNewGame({ players, firstPlayerId: "p2", startingLife: 25 }),
    ),
  );
  const form = createFormFromGame(game);
  const names = (list: typeof form.players) =>
    list.map(({ name, commanders }) => [
      name,
      ...commanders.map((c) => c.name),
    ]);
  const ids = form.players.flatMap(({ id, commanders }) => [
    id,
    ...commanders.map((commander) => commander.id),
  ]);

  expect(form.startingLife).toBe("25");
  expect(names(form.players)).toEqual(names(players));
  expect(new Set(ids).size).toBe(9);
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{32}$/);
});

test("nobody goes first in an empty form, and in the form after a game", () => {
  const game = expectGame(createGame(sampleNewGame({ firstPlayerId: "p2" })));

  expect(createEmptyForm().firstPlayerId).toBeUndefined();
  expect(createFormFromGame(game).firstPlayerId).toBeUndefined();
});

test("a random choice is one of the players", () => {
  const form = chooseRandomFirstPlayer(createEmptyForm());
  expect(form.players.map(({ id }) => id)).toContain(form.firstPlayerId);
});

test("removing the player who goes first leaves nobody chosen", () => {
  const empty = createEmptyForm();
  for (const { id } of empty.players) {
    const form = removePlayer({ ...empty, firstPlayerId: id }, id);
    expect(form.players).toHaveLength(3);
    expect(form.firstPlayerId).toBeUndefined();
  }
});

test("removing another player keeps the choice, also when nobody is chosen", () => {
  const empty = createEmptyForm();
  const [one, two, three] = empty.players.map(({ id }) => id);
  const chosen = { ...empty, firstPlayerId: two };

  expect(removePlayer(chosen, one).firstPlayerId).toBe(two);
  expect(removePlayer(chosen, three).firstPlayerId).toBe(two);
  expect(removePlayer(empty, one).firstPlayerId).toBeUndefined();
});
