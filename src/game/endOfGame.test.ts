import { describe, expect, test } from "vitest";
import { addEvent } from "./addEvent";
import { createGame } from "./createGame";
import { findGameEnd } from "./gameStatus";
import {
  addAll,
  expectGame,
  oneEventOfEachType,
  sampleConcession,
  sampleDraw,
  sampleElimination,
  sampleNewGame,
  samplePlayers,
  sampleWin,
} from "./testGame";

/** The rules of addEvent for the end of the game, and for what comes after. */

const newGame = expectGame(createGame(sampleNewGame()));

/** Three players, of whom only "p1" is still in the game. */
const onePlayerLeft = addAll(
  expectGame(createGame(sampleNewGame({ players: samplePlayers(3) }))),
  sampleElimination({ playerId: "p2" }),
  sampleConcession({ playerId: "p3" }),
);

const ends = [sampleWin({ id: "end" }), sampleDraw({ id: "end" })];

describe.each(ends)("a game can end with a $result", (end) => {
  test.each([
    { left: "1 player", game: onePlayerLeft },
    { left: "all 6 players", game: newGame },
  ])("with $left left", ({ game }) => {
    expect(findGameEnd(game)).toBeUndefined();

    const ended = expectGame(addEvent(game, end));

    expect(ended.events).toEqual([...game.events, end]);
    expect(findGameEnd(ended)).toEqual(end);
  });
});

describe("the winner", () => {
  // "p1-c1" is a commander, so it is not a player.
  test.each(["nobody", "", "p1-c1"])("cannot be '%s'", (winnerId) => {
    expect(addEvent(newGame, sampleWin({ winnerId }))).toEqual({
      ok: false,
      reason: "unknown-player",
    });
  });

  test.each([
    { wayOut: "eliminated", winnerId: "p2" },
    { wayOut: "conceded", winnerId: "p3" },
  ])("cannot be a player who $wayOut", ({ winnerId }) => {
    expect(addEvent(onePlayerLeft, sampleWin({ id: "end", winnerId }))).toEqual(
      { ok: false, reason: "player-out" },
    );
  });
});

describe.each(ends)("after a $result", (end) => {
  test.each(oneEventOfEachType)("a $type event is refused", (event) => {
    const ended = expectGame(addEvent(newGame, end));

    expect(addEvent(ended, event)).toEqual({ ok: false, reason: "game-ended" });
  });

  // "p2" is out too, but the end of the game is the reason that matters.
  test("the reason is the end, also for a player who is out", () => {
    const ended = expectGame(addEvent(onePlayerLeft, end));

    expect(
      addEvent(ended, sampleElimination({ id: "next", playerId: "p2" })),
    ).toEqual({ ok: false, reason: "game-ended" });
  });
});
