import { expect, test } from "vitest";
import { calculateWinRates, type WinRate } from "./calculateWinRates";
import { createGame } from "./createGame";
import type { Game, GameEvent } from "./game";
import {
  addAll,
  expectGame,
  sampleConcession,
  sampleDraw,
  sampleElimination,
  sampleLifeChange,
  sampleWin,
} from "./testGame";

/** The name of a player, and their commanders. */
type Seat = [name: string, ...commanders: string[]];

let gameCount = 0;

/** A game that started at this time. The players have the IDs "p1", "p2" and so on. */
function game(startedAt: number, seats: Seat[], ...events: GameEvent[]): Game {
  const newGame = createGame({
    id: `game-${++gameCount}`,
    startedAt,
    players: seats.map(([name, ...commanders], index) => ({
      id: `p${index + 1}`,
      name,
      commanders: commanders.map((name, number) => ({
        id: `p${index + 1}-c${number + 1}`,
        name,
      })),
    })),
    firstPlayerId: "p1",
  });
  return addAll(expectGame(newGame), ...events);
}

const wonBy = (player: number) => sampleWin({ winnerId: `p${player}` });
const draw = sampleDraw();

/** Each line as "name: wins/games percent%". */
function short(lines: readonly WinRate[]): string[] {
  return lines.map(
    ({ name, wins, games, percent }) => `${name}: ${wins}/${games} ${percent}%`,
  );
}

const players = (...games: Game[]) => short(calculateWinRates(games).players);
const commanders = (...games: Game[]) =>
  short(calculateWinRates(games).commanders);

const TWO: Seat[] = [
  ["Anna", "Atraxa"],
  ["Marco", "Krenko"],
];

test("without games there are no lines", () => {
  expect(calculateWinRates([])).toEqual({ players: [], commanders: [] });
});

test("a win counts for the winner, and the game for everyone", () => {
  const won = game(1, TWO, wonBy(2));
  expect(players(won)).toEqual(["Marco: 1/1 100%", "Anna: 0/1 0%"]);
  expect(commanders(won)).toEqual(["Krenko: 1/1 100%", "Atraxa: 0/1 0%"]);
});

test("a draw is a game for everyone and a win for nobody", () => {
  const games = [game(1, TWO, draw), game(2, TWO, wonBy(1))];
  expect(players(...games)).toEqual(["Anna: 1/2 50%", "Marco: 0/2 0%"]);
  expect(commanders(...games)).toEqual(["Atraxa: 1/2 50%", "Krenko: 0/2 0%"]);
});

test("a game that has not ended does not count, also with one player left", () => {
  const unfinished = [
    game(3, TWO),
    game(4, TWO, sampleLifeChange()),
    game(5, [["ANNA", "ATRAXA"], TWO[1]], sampleElimination()),
  ];
  expect(calculateWinRates(unfinished)).toEqual({
    players: [],
    commanders: [],
  });
  // Nor does it decide how a name is written.
  expect(players(...unfinished, game(1, TWO, wonBy(1)))).toEqual([
    "Anna: 1/1 100%",
    "Marco: 0/1 0%",
  ]);
});

test("eliminations and conceding change nothing: only the winner has a win", () => {
  const four: Seat[] = [...TWO, ["Sara", "Zur"], ["Luca", "Edgar"]];
  const games = [
    game(
      1,
      four,
      sampleElimination({ playerId: "p1" }),
      sampleConcession({ playerId: "p2" }),
      sampleElimination({ playerId: "p4" }),
      wonBy(3),
    ),
    // The others are still in the game when it ends.
    game(2, four, sampleConcession({ playerId: "p3" }), wonBy(1)),
    // Nobody wins, also not the ones who are still in.
    game(3, four, sampleElimination({ playerId: "p4" }), draw),
  ];
  expect(players(...games)).toEqual([
    "Anna: 1/3 33%",
    "Sara: 1/3 33%",
    "Luca: 0/3 0%",
    "Marco: 0/3 0%",
  ]);
});

test("a pair is one line in either order, apart from each commander alone", () => {
  const other: Seat = ["Marco", "Krenko"];
  const games = [
    game(1, [["Anna", "Tymna", "Thrasios"], other], wonBy(1)),
    game(2, [["Sara", "thrasios", "TYMNA"], other], wonBy(2)),
    game(3, [["Anna", "Tymna", "Thrasios"], other], draw),
    game(4, [["Anna", "Tymna"], other], wonBy(1)),
    game(5, [["Anna", "Thrasios"], other], wonBy(2)),
    game(6, [["Anna", "Tymna", "Kraum"], other], wonBy(1)),
  ];
  expect(commanders(...games)).toEqual([
    "Krenko: 2/6 33%",
    "Tymna + Thrasios: 1/3 33%",
    "Tymna: 1/1 100%",
    "Tymna + Kraum: 1/1 100%",
    "Thrasios: 0/1 0%",
  ]);
});

test("no typed name is taken for a pair", () => {
  const { commanders } = calculateWinRates([
    game(
      1,
      [
        ["Anna", "A", "B"],
        ["Marco", "A + B"],
        ["Sara", '["a","b"]'],
        ["Luca", 'a","b'],
        ["Giulia", "A,B"],
      ],
      wonBy(1),
    ),
  ]);
  expect(commanders).toHaveLength(5);
  expect(new Set(commanders.map(({ key }) => key)).size).toBe(5);
  expect(commanders[0]).toMatchObject({ name: "A + B", wins: 1, games: 1 });
});

test("a pair of the same name twice is not that commander alone", () => {
  const seats: Seat[] = [
    ["Anna", "Rat", "Rat"],
    ["Marco", "Rat"],
  ];
  expect(commanders(game(1, seats, wonBy(1)))).toEqual([
    "Rat + Rat: 1/1 100%",
    "Rat: 0/1 0%",
  ]);
});

test("the same commander or pair used by two players is one game", () => {
  const seats: Seat[] = [
    ["Anna", "Krenko"],
    ["Marco", "KRENKO"],
    ["Sara", "Tymna", "Thrasios"],
    ["Luca", "Thrasios", "Tymna"],
  ];
  expect(commanders(game(1, seats, wonBy(2)))).toEqual([
    "Krenko: 1/1 100%",
    "Tymna + Thrasios: 0/1 0%",
  ]);
  expect(commanders(game(1, seats, wonBy(4)))).toEqual([
    "Tymna + Thrasios: 1/1 100%",
    "Krenko: 0/1 0%",
  ]);
  expect(commanders(game(1, seats, draw))).toEqual([
    "Krenko: 0/1 0%",
    "Tymna + Thrasios: 0/1 0%",
  ]);
});

test("names differ by accents, but not by capitals and spaces", () => {
  const games = [
    // The accent as a character of its own, and as a part of the letter.
    game(1, [["Jose\u0301", "Lim-Du\u0302l"], TWO[1]], wonBy(1)),
    game(2, [["JOS\u00c9", "lim-d\u00fbl"], TWO[1]], wonBy(1)),
    game(3, [["  Jos\u00e9 ", " Lim-D\u00fbl"], TWO[1]], draw),
    game(4, [["Jose", "Lim-Dul"], TWO[1]], draw),
  ];
  expect(players(...games)).toEqual([
    "Marco: 0/4 0%",
    "Jos\u00e9: 2/3 67%",
    "Jose: 0/1 0%",
  ]);
  expect(commanders(...games)).toEqual([
    "Krenko: 0/4 0%",
    "Lim-D\u00fbl: 2/3 67%",
    "Lim-Dul: 0/1 0%",
  ]);
});

test("names are shown as in the newest game that counts, pairs with their order", () => {
  const games = [
    game(2, [["anna  maria", "THRASIOS", "tymna"], TWO[1]], draw),
    game(1, [["Anna Maria", "Tymna", "Thrasios"], TWO[1]], draw),
    game(3, [["ANNA MARIA", "Tymna", "Thrasios"], TWO[1]]),
  ];
  for (const list of [games, games.toReversed()]) {
    expect(players(...list)).toEqual(["anna maria: 0/2 0%", "Marco: 0/2 0%"]);
    expect(commanders(...list)).toEqual([
      "Krenko: 0/2 0%",
      "THRASIOS + tymna: 0/2 0%",
    ]);
  }
});

test("most games first, then the win rate, then the name, for any order of the games", () => {
  const seats = (...names: string[]) =>
    names.map((name): Seat => [name, `Deck of ${name}`]);
  const games = [
    game(1, seats("Zoe", "Marco", "Élodie"), wonBy(1)),
    game(2, seats("Zoe", "Marco", "Élodie"), wonBy(2)),
    game(3, seats("Zoe", "Marco", "anna"), wonBy(2)),
    game(4, seats("Zoe", "Bruno", "Fabio"), draw),
    // At the same moment, with another spelling: this must not depend on the order either.
    game(5, seats("Sara", "bruno"), wonBy(1)),
    game(5, seats("SARA", "BRUNO"), wonBy(1)),
  ];
  const expected = [
    "Zoe: 1/4 25%",
    "Marco: 2/3 67%",
    "bruno: 0/3 0%",
    // Fewer games than Zoe and Marco, although the rate is higher.
    "Sara: 2/2 100%",
    "Élodie: 0/2 0%",
    "anna: 0/1 0%",
    "Fabio: 0/1 0%",
  ];
  const orders = [
    games,
    games.toReversed(),
    [...games.slice(3), ...games.slice(0, 3)],
  ];
  for (const order of orders) {
    expect(players(...order)).toEqual(expected);
    expect(commanders(...order)).toEqual(
      expected.map((line) => `Deck of ${line}`),
    );
  }
});

test.each([
  [1, 3, 33],
  [2, 3, 67],
  [1, 8, 13],
  [3, 3, 100],
  [0, 3, 0],
])("%i wins in %i games are %i%%", (wins, count, percent) => {
  const games = Array.from({ length: count }, (_, index) =>
    game(index + 1, TWO, wonBy(index < wins ? 1 : 2)),
  );
  const { players } = calculateWinRates(games);
  expect(players.find(({ name }) => name === "Anna")).toMatchObject({
    wins,
    games: count,
    percent,
  });
});

test("the games stay as they are", () => {
  const games = [game(1, TWO, wonBy(1)), game(2, TWO, draw)];
  const before = JSON.stringify(games);
  calculateWinRates(games);
  expect(JSON.stringify(games)).toBe(before);
});
