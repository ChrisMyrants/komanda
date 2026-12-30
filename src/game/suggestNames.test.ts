import { expect, test } from "vitest";
import type { Game, Player } from "./game";
import {
  collectUsedNames,
  NO_USED_NAMES,
  suggestCommanderNames,
  suggestPlayerNames,
} from "./suggestNames";

/** The name of a player, and their commanders. */
type Seat = [name: string, ...commanders: string[]];

function players(seats: Seat[]): Player[] {
  return seats.map(([name, ...commanders], index) => ({
    id: `p${index + 1}`,
    name,
    commanders: commanders.map((name, number) => ({
      id: `p${index + 1}-c${number + 1}`,
      name,
    })),
  }));
}

/** A game that started at this time. */
function game(startedAt: number, ...seats: Seat[]): Game {
  return {
    id: `game-${startedAt}`,
    startedAt,
    startingLife: 40,
    players: players(seats),
    firstPlayerId: "p1",
    events: [],
  };
}

/** What is suggested for player 1, when these names are in the other fields. */
function suggestPlayers(games: Game[], typed: string, ...others: string[]) {
  const form = players([typed, ...others].map((name): Seat => [name, ""]));
  return suggestPlayerNames(collectUsedNames(games), form, "p1");
}

/** What is suggested for the first commander of this player. */
function suggestCommanders(
  games: Game[],
  player: string,
  typed: string,
  ...second: string[]
) {
  const [form] = players([[player, typed, ...second]]);
  return suggestCommanderNames(collectUsedNames(games), form, "p1-c1");
}

test("without games nothing is suggested", () => {
  const form = players([["", ""]]);
  expect(suggestPlayerNames(NO_USED_NAMES, form, "p1")).toEqual([]);
  expect(suggestCommanderNames(NO_USED_NAMES, form[0], "p1-c1")).toEqual([]);
});

test("an empty field gets the 5 names that were used last", () => {
  // Not in the order of time, and "Anna" is in the oldest and in the newest game.
  const games = [
    game(2, ["Sara", "s"], ["Luca", "l"]),
    game(1, ["Anna", "a"], ["Marco", "m"]),
    game(4, ["Anna", "a"], ["Giulia", "g"]),
    game(3, ["Paolo", "p"], ["Sara", "s"]),
  ];
  const latest = ["Anna", "Giulia", "Paolo", "Sara", "Luca"];
  expect(suggestPlayers(games, "")).toEqual(latest);
  expect(suggestPlayers(games, "  ")).toEqual(latest);
  expect(suggestPlayers(games.toReversed(), "")).toEqual(latest);
  // The sixth one is still there for those who type it.
  expect(suggestPlayers(games, "m")).toEqual(["Marco"]);
});

const search = [
  game(
    1,
    ["Anna Maria", "Atraxa, Praetors' Voice"],
    ["José", "Yawgmoth's Heir"],
    ["Hanna", "Lim-Dûl the Necromancer"],
    ["ÉLODIE", "K'rrik, Son of Yawgmoth"],
    ["🐉 Drago", "(Morph) 2nd"],
  ),
];

test.each([
  ["an", ["Anna Maria"]],
  ["AN", ["Anna Maria"]],
  ["mar", ["Anna Maria"]],
  // The words have to follow each other, and extra spaces do not count.
  [" anna   m", ["Anna Maria"]],
  ["anna x", []],
  // In the middle of a word.
  ["nna", []],
  ["jose", ["José"]],
  ["JOSÉ", ["José"]],
  ["jose\u0300", ["José"]],
  // Already in the field, in either of its two forms.
  ["Jos\u00e9", []],
  ["Jose\u0301", []],
  ["elo", ["ÉLODIE"]],
  ["élo", ["ÉLODIE"]],
  ["ann\u00e0", ["Anna Maria"]],
  ["🐉", ["🐉 Drago"]],
  ["drago", ["🐉 Drago"]],
])("a player is found by '%s': %j", (typed, names) => {
  expect(suggestPlayers(search, typed)).toEqual(names);
});

test.each([
  ["prae", ["Atraxa, Praetors' Voice"]],
  ["voice", ["Atraxa, Praetors' Voice"]],
  ["atraxa, p", ["Atraxa, Praetors' Voice"]],
  ["dul", ["Lim-Dûl the Necromancer"]],
  ["lim-d", ["Lim-Dûl the Necromancer"]],
  ["yaw", ["Yawgmoth's Heir", "K'rrik, Son of Yawgmoth"]],
  ["morph", ["(Morph) 2nd"]],
  ["(m", ["(Morph) 2nd"]],
  ["2", ["(Morph) 2nd"]],
  // The end of "Yawgmoth's" is not a word.
  ["s", ["K'rrik, Son of Yawgmoth"]],
  // Signs with a meaning in a search pattern are only text here.
  [".", []],
  ["(", ["(Morph) 2nd"]],
])("a commander is found by '%s': %j", (typed, names) => {
  expect(suggestCommanders(search, "", typed)).toEqual(names);
});

test("the same name is suggested once, in the way it was written last", () => {
  const games = [
    game(1, ["ANNA", "Krenko"], ["Jose\u0301", "x"]),
    game(3, ["anna", "KRENKO"], ["Marco", "y"]),
    game(2, ["Anna", "krenko"], ["JOSÉ", "x"]),
  ];
  expect(suggestPlayers(games, "")).toEqual(["anna", "Marco", "JOSÉ"]);
  expect(suggestCommanders(games, "", "k")).toEqual(["KRENKO"]);
  // The accent makes it another name: decision 10.
  expect(suggestPlayers([...games, game(4, ["Jose", "x"])], "j")).toEqual([
    "Jose",
    "JOSÉ",
  ]);
});

test("names in the other player fields are left out, however they are written", () => {
  const games = [game(1, ["Anna", "a"], ["Marco", "m"], ["José", "j"])];
  expect(suggestPlayers(games, "", " anna ", "jose\u0301")).toEqual(["Marco"]);
  expect(suggestPlayers(games, "", "", "Ann")).toEqual([
    "Anna",
    "Marco",
    "José",
  ]);
});

test("a name that is already in the field is left out, but not another spelling", () => {
  const games = [game(1, ["Anna", "a"], ["Annalisa", "b"])];
  expect(suggestPlayers(games, "Anna")).toEqual(["Annalisa"]);
  expect(suggestPlayers(games, "anna")).toEqual(["Anna", "Annalisa"]);
  expect(suggestCommanders(games, "", "b")).toEqual([]);
  expect(suggestCommanders(games, "", "B")).toEqual(["b"]);
});

const played = [
  game(1, ["Anna", "Old one", "Partner"], ["Marco", "Krenko"]),
  game(2, ["ANNA", "Atraxa"], ["Marco", "Edgar"]),
  // Marco borrows a commander of Anna, which does not make it Anna's latest one.
  game(3, ["Sara", "Zur"], ["Marco", "old ONE"]),
];

test("the commanders of the player come first, and then the others", () => {
  const own = ["Atraxa", "old ONE", "Partner"];
  expect(suggestCommanders(played, " anna", "")).toEqual([
    ...own,
    "Zur",
    "Edgar",
  ]);
  expect(suggestCommanders(played, "Marco", "")).toEqual([
    "old ONE",
    "Edgar",
    "Krenko",
    "Zur",
    "Atraxa",
  ]);
  // A player without games, or without a name yet.
  for (const name of ["Luca", ""]) {
    expect(suggestCommanders(played, name, "")).toEqual([
      "Zur",
      "old ONE",
      "Atraxa",
      "Edgar",
      "Partner",
    ]);
  }
});

test("typing keeps the commanders of the player first", () => {
  const games = [
    game(1, ["Anna", "Kenrith"], ["Marco", "Krenko"]),
    game(2, ["Sara", "Kaalia"], ["Marco", "Zur"]),
  ];
  expect(suggestCommanders(games, "Anna", "k")).toEqual([
    "Kenrith",
    "Kaalia",
    "Krenko",
  ]);
});

test("only the other commander of the same player is left out", () => {
  expect(suggestCommanders(played, "Anna", "", "atraxa")).toEqual([
    "old ONE",
    "Partner",
    "Zur",
    "Edgar",
    "Krenko",
  ]);
  const [form] = players([["Anna", "Partner", "x"]]);
  const used = collectUsedNames(played);
  expect(suggestCommanderNames(used, form, "p1-c2")).toEqual([]);
  const [empty] = players([["Anna", "Partner", ""]]);
  expect(suggestCommanderNames(used, empty, "p1-c2")).not.toContain("Partner");
});
