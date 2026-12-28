import { describe, expect, test } from "vitest";
import { addEvent } from "./addEvent";
import { calculateCommanderDamage } from "./calculateCommanderDamage";
import { calculateEliminationSuggestions } from "./calculateEliminationSuggestions";
import { createGame } from "./createGame";
import { playerIdsOut, playersStillIn } from "./gameStatus";
import {
  addAll,
  expectGame,
  listDamage,
  sampleCommanderDamage,
  sampleConcession,
  sampleElimination,
  sampleLifeChange,
  sampleNewGame,
  samplePlayers,
  samplePoisonChange,
} from "./testGame";

/** The rules of addEvent for players who go out, and for players who are. */

const newGame = expectGame(createGame(sampleNewGame()));

const waysOut = [sampleElimination(), sampleConcession()];

test("a suggested player stays in the game until an elimination is added", () => {
  const suggested = addAll(newGame, sampleLifeChange({ amount: -40 }));
  expect(calculateEliminationSuggestions(suggested)).toHaveLength(1);
  expect(playerIdsOut(suggested)).toEqual([]);
  expect(playersStillIn(suggested)).toEqual(newGame.players);

  // The player can still change, for example when a card saves them.
  expect(
    addEvent(suggested, sampleLifeChange({ id: "next", amount: 5 })).ok,
  ).toBe(true);

  const eliminated = expectGame(
    addEvent(suggested, sampleElimination({ id: "next" })),
  );
  expect(playerIdsOut(eliminated)).toEqual(["p1"]);
});

test.each(waysOut)("$type is accepted without a suggestion", (event) => {
  expect(calculateEliminationSuggestions(newGame)).toEqual([]);

  const game = expectGame(addEvent(newGame, event));

  expect(playerIdsOut(game)).toEqual(["p1"]);
  expect(playersStillIn(game)).toEqual(newGame.players.slice(1));
});

test("elimination and conceding are recorded as different types", () => {
  const game = addAll(
    newGame,
    sampleElimination({ playerId: "p4" }),
    sampleConcession({ playerId: "p2" }),
  );

  expect(game.events).toEqual([
    sampleElimination({ id: "event-1", playerId: "p4" }),
    sampleConcession({ id: "event-2", playerId: "p2" }),
  ]);
  expect(playerIdsOut(game)).toEqual(["p4", "p2"]);
});

// "p1-c1" is a commander, so it is not a player.
describe.each(waysOut)("$type of an unknown player", (event) => {
  test.each(["nobody", "p1-c1"])("refuses '%s'", (playerId) => {
    expect(addEvent(newGame, { ...event, playerId })).toEqual({
      ok: false,
      reason: "unknown-player",
    });
  });
});

describe.each(waysOut)("a player who is out by $type", (event) => {
  const game = addAll(newGame, event);

  test.each([
    sampleLifeChange({ id: "next" }),
    sampleCommanderDamage({ id: "next" }),
    samplePoisonChange({ id: "next" }),
    sampleElimination({ id: "next" }),
    sampleConcession({ id: "next" }),
  ])("can have no $type event", (next) => {
    expect(addEvent(game, next)).toEqual({ ok: false, reason: "player-out" });
  });

  test("has a commander that can still deal damage to others", () => {
    const damage = sampleCommanderDamage({
      id: "next",
      commanderId: "p1-c1",
      playerId: "p2",
      amount: 5,
    });
    const after = expectGame(addEvent(game, damage));

    expect(listDamage(calculateCommanderDamage(after))).toEqual([
      "p1-c1 > p2: 5",
    ]);
  });
});

describe.each([2, 6])("the last player of %i", (playerCount) => {
  const players = samplePlayers(playerCount);
  // Everyone except "p1" goes out.
  const game = addAll(
    expectGame(createGame(sampleNewGame({ players }))),
    ...players.slice(1).map(({ id }) => sampleElimination({ playerId: id })),
  );

  test.each(waysOut)("cannot go out by $type", (event) => {
    expect(addEvent(game, { ...event, id: "next" })).toEqual({
      ok: false,
      reason: "last-player",
    });
  });
});
