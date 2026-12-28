import { expect, test } from "vitest";
import { createGame } from "./createGame";
import { canSomeoneGoOut } from "./gameStatus";
import {
  addAll,
  expectGame,
  sampleConcession,
  sampleElimination,
  sampleNewGame,
  samplePlayers,
} from "./testGame";

test("someone can go out until one player is left", () => {
  const threePlayers = expectGame(
    createGame(sampleNewGame({ players: samplePlayers(3) })),
  );
  const oneOut = addAll(threePlayers, sampleElimination({ playerId: "p2" }));
  const twoOut = addAll(
    threePlayers,
    sampleElimination({ playerId: "p2" }),
    sampleConcession({ playerId: "p3" }),
  );

  expect([threePlayers, oneOut, twoOut].map(canSomeoneGoOut)).toEqual([
    true,
    true,
    false,
  ]);
});
