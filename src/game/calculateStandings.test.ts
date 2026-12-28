import { expect, test } from "vitest";
import { calculateStandings } from "./calculateStandings";
import { createGame } from "./createGame";
import type { GameEvent } from "./game";
import {
  addAll,
  expectGame,
  sampleConcession,
  sampleDraw,
  sampleElimination,
  sampleNewGame,
  samplePlayers,
  sampleWin,
} from "./testGame";

/** The standings in a short form, such as "1 p3", or undefined. */
function standingsAfter(playerCount: number, ...events: GameEvent[]) {
  const players = samplePlayers(playerCount);
  const newGame = expectGame(createGame(sampleNewGame({ players })));
  return calculateStandings(addAll(newGame, ...events))?.map(
    ({ place, playerId }) => `${place} ${playerId}`,
  );
}

const eliminated = (playerId: string) => sampleElimination({ playerId });
const conceded = (playerId: string) => sampleConcession({ playerId });
const wonBy = (winnerId: string) => sampleWin({ winnerId });

test.each([
  { moment: "in a new game", events: [] },
  { moment: "with one player left", events: [eliminated("p1")] },
])("there are none $moment", ({ events }) => {
  expect(standingsAfter(2, ...events)).toBeUndefined();
});

test("a 6-player game to the last player", () => {
  expect(
    standingsAfter(
      6,
      eliminated("p4"),
      conceded("p1"),
      eliminated("p6"),
      eliminated("p2"),
      conceded("p5"),
      wonBy("p3"),
    ),
  ).toEqual(["1 p3", "2 p5", "3 p2", "4 p6", "5 p1", "6 p4"]);
});

test("an early win, with 3 players left and 3 out", () => {
  expect(
    standingsAfter(
      6,
      conceded("p5"),
      eliminated("p1"),
      eliminated("p3"),
      wonBy("p4"),
    ),
  ).toEqual(["1 p4", "2 p2", "2 p6", "4 p3", "5 p1", "6 p5"]);
});

test("a draw, with 2 players left and 2 out", () => {
  expect(
    standingsAfter(4, eliminated("p3"), conceded("p1"), sampleDraw()),
  ).toEqual(["1 p2", "1 p4", "3 p1", "4 p3"]);
});

test("a draw with nobody out", () => {
  expect(standingsAfter(4, sampleDraw())).toEqual([
    "1 p1",
    "1 p2",
    "1 p3",
    "1 p4",
  ]);
});

test("follow the order of adding, also when times go backwards", () => {
  expect(
    standingsAfter(
      4,
      sampleElimination({ playerId: "p2", time: 4000 }),
      sampleConcession({ playerId: "p4", time: 3000 }),
      sampleElimination({ playerId: "p1", time: 2000 }),
      sampleWin({ winnerId: "p3", time: 1000 }),
    ),
  ).toEqual(["1 p3", "2 p1", "3 p4", "4 p2"]);
});
