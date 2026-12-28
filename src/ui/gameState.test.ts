import { expect, test } from "vitest";
import { calculateLife } from "../game/calculateLife";
import { createGame } from "../game/createGame";
import { expectGame, sampleNewGame } from "../game/testGame";
import {
  addAllTaps,
  addFinishedTaps,
  canUndo,
  startGameState,
  tapLife,
  undo,
  type GameState,
} from "./gameState";
import { waitingAmount } from "./tapGroups";

const START = 1_800_000_000_000;
const newState = startGameState(expectGame(createGame(sampleNewGame())));

/** Taps written as [player, amount, milliseconds after the start]. */
function tapAll(state: GameState, ...taps: [string, number, number][]) {
  return taps.reduce(
    (state, [playerId, amount, ms]) =>
      tapLife(state, {
        id: `tap-${playerId}-${ms}`,
        playerId,
        amount,
        time: START + ms,
      }),
    state,
  );
}

/** The events in a short form: player, amount, and time after the start. */
function changes({ game }: GameState) {
  return game.events.map((event) => [
    "playerId" in event && event.playerId,
    "amount" in event && event.amount,
    event.time - START,
  ]);
}

test("taps on one player wait together and become one event", () => {
  const tapped = tapAll(newState, ["p1", -1, 0], ["p1", -1, 1400]);
  expect(waitingAmount(tapped.waitingTaps, "p1")).toBe(-2);
  expect(changes(tapped)).toEqual([]);

  // 1.5 seconds after the last tap, not after the first.
  expect(addFinishedTaps(tapped, START + 2899)).toBe(tapped);
  const finished = addFinishedTaps(tapped, START + 2900);
  expect(changes(finished)).toEqual([["p1", -2, 1400]]);
  expect(finished.waitingTaps).toEqual([]);
  expect(calculateLife(finished.game).get("p1")).toBe(38);
});

test("a tap after the wait starts a new event, even if the timer is late", () => {
  const state = tapAll(newState, ["p1", -1, 0], ["p1", -1, 1500]);

  expect(changes(state)).toEqual([["p1", -1, 0]]);
  expect(waitingAmount(state.waitingTaps, "p1")).toBe(-1);
});

test("two players who tap at the same time have their own groups and waits", () => {
  const tapped = tapAll(
    newState,
    ["p1", -1, 0],
    ["p2", 1, 0],
    ["p1", -1, 100],
    ["p2", 1, 900],
  );
  expect(waitingAmount(tapped.waitingTaps, "p1")).toBe(-2);
  expect(waitingAmount(tapped.waitingTaps, "p2")).toBe(2);
  expect(waitingAmount(tapped.waitingTaps, "p3")).toBe(0);

  const firstFinished = addFinishedTaps(tapped, START + 1600);
  expect(changes(firstFinished)).toEqual([["p1", -2, 100]]);
  expect(waitingAmount(firstFinished.waitingTaps, "p2")).toBe(2);

  const bothFinished = addFinishedTaps(firstFinished, START + 2400);
  expect(changes(bothFinished)).toEqual([
    ["p1", -2, 100],
    ["p2", 2, 900],
  ]);
});

test("a sum of 0 adds nothing", () => {
  const state = tapAll(newState, ["p1", 1, 0], ["p1", -1, 100]);

  expect(changes(addAllTaps(state))).toEqual([]);
  expect(canUndo(state)).toBe(false);
});

test("waiting taps are added in the order of each player's last tap", () => {
  const tapped = tapAll(
    newState,
    ["p1", -1, 0],
    ["p2", -1, 100],
    ["p3", -1, 200],
    ["p1", -1, 300],
  );

  expect(changes(addAllTaps(tapped))).toEqual([
    ["p2", -1, 100],
    ["p3", -1, 200],
    ["p1", -2, 300],
  ]);
});

test("undo adds the waiting taps and takes back the latest", () => {
  const tapped = tapAll(newState, ["p1", -1, 0], ["p2", -1, 100]);
  const undone = undo(tapped);

  expect(changes(undone)).toEqual([["p1", -1, 0]]);
  expect(undone.waitingTaps).toEqual([]);
  expect(undone.undoneEvent).toMatchObject({ playerId: "p2", amount: -1 });
  expect(tapAll(undone, ["p1", 1, 5000]).undoneEvent).toBeUndefined();
});

test("undo goes back to the start, and then changes nothing", () => {
  const undone = undo(undo(tapAll(newState, ["p1", -1, 0], ["p2", -1, 1])));

  expect(undone.game).toEqual(newState.game);
  expect(canUndo(undone)).toBe(false);
  expect(undo(undone)).toBe(undone);
});
