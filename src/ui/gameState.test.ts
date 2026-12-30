import { expect, test } from "vitest";
import { calculateLife } from "../game/calculateLife";
import { createGame } from "../game/createGame";
import {
  expectGame,
  sampleCommanderDamage,
  sampleConcession,
  sampleDraw,
  sampleElimination,
  sampleLifeChange,
  sampleNewGame,
  samplePlayers,
  samplePoisonChange,
  sampleWin,
} from "../game/testGame";
import type { SavedGame } from "../storage/gameStorage";
import {
  addAllTaps,
  addFinishedTaps,
  canUndo,
  changeNote,
  endGame,
  goOut,
  keepPlaying,
  putWinnerAside,
  restoreGameState,
  startGameState,
  tap,
  toSavedGame,
  undo,
  type GameState,
} from "./gameState";
import { waitingAmount, type TapEvent } from "./tapGroups";

const START = 1_800_000_000_000;
const newState = startGameState(expectGame(createGame(sampleNewGame())));

/** Taps on life written as [player, amount, milliseconds after the start]. */
function tapAll(state: GameState, ...taps: [string, number, number][]) {
  return taps.reduce(
    (state, [playerId, amount, ms]) =>
      tap(state, {
        type: "life-change",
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

/** Any kind of taps, 100 ms after each other, on "p1" unless they say otherwise. */
function tapInTurn(state: GameState, ...taps: TapEvent[]) {
  return taps.reduce(
    (state, one, index) =>
      tap(state, { ...one, id: `turn-${index}`, time: START + index * 100 }),
    state,
  );
}

const damageFrom = (commanderId: string) =>
  sampleCommanderDamage({ commanderId, amount: 1 });
const poison = (amount: number) => samplePoisonChange({ amount });
const life = (amount: number) => sampleLifeChange({ amount });

test("life, damage of each commander and poison have their own groups", () => {
  const tapped = tapInTurn(
    newState,
    damageFrom("p2-c1"),
    life(-1),
    poison(1),
    damageFrom("p3-c1"),
    poison(1),
    damageFrom("p2-c1"),
  );
  expect(tapped.game.events).toEqual([]);

  // In the order of their last taps, with the ID of the first.
  expect(addAllTaps(tapped).game.events).toEqual([
    { ...life(-1), id: "turn-1", time: START + 100 },
    { ...damageFrom("p3-c1"), id: "turn-3", time: START + 300 },
    { ...poison(2), id: "turn-2", time: START + 400 },
    { ...damageFrom("p2-c1"), amount: 2, id: "turn-0", time: START + 500 },
  ]);
});

test("a poison sum of 0 adds nothing", () => {
  const tapped = tapInTurn(newState, poison(1), poison(-1));

  expect(addAllTaps(tapped).game.events).toEqual([]);
});

test("taps that would bring poison below 0 are ignored", () => {
  const twoPoison = addAllTaps(tapInTurn(newState, poison(1), poison(1)));
  const minus = (id: string) =>
    ({ ...poison(-1), id, time: START + 5000 }) as const;
  const tapped = ["a", "b", "c"].reduce(
    (state, id) => tap(state, minus(id)),
    twoPoison,
  );

  expect(addAllTaps(tapped).game.events.slice(1)).toEqual([
    { ...minus("a"), amount: -2 },
  ]);
});

const outEvent = sampleElimination({ id: "out", time: START + 5000 });

test("going out adds the waiting taps first, and later ones are ignored", () => {
  const tapped = tapInTurn(
    newState,
    damageFrom("p2-c1"),
    sampleLifeChange({ playerId: "p2", amount: 1 }),
    poison(1),
  );
  const out = goOut(tapped, outEvent);
  expect(out.game.events.map(({ type }) => type)).toEqual([
    "commander-damage",
    "life-change",
    "poison-change",
    "elimination",
  ]);
  expect(out.waitingTaps).toEqual([]);
  expect(out.outEvent).toEqual(outEvent);

  // Someone else taps on that player at the same moment.
  const late = { time: START + 5001, id: "late" };
  for (const change of [life(-1), damageFrom("p3-c1"), poison(1)]) {
    expect(tap(out, { ...change, ...late })).toBe(out);
  }

  const undone = undo(out);
  expect(undone.game.events).toEqual(out.game.events.slice(0, -1));
  expect(undone.undoneEvent).toEqual(outEvent);
  expect(undone.outEvent).toBeUndefined();
});

test("a second tap on 'Out', or one for the last player, changes nothing", () => {
  const twoPlayers = startGameState(
    expectGame(createGame(sampleNewGame({ players: samplePlayers(2) }))),
  );
  const out = goOut(twoPlayers, outEvent);

  for (const playerId of ["p1", "p2"]) {
    const again = goOut(out, sampleConcession({ id: "again", playerId }));
    expect(again.game).toBe(out.game);
  }
});

test("a reason that goes away and comes back in one go is forgotten", () => {
  const atZero = addAllTaps(tapAll(newState, ["p1", -40, 0]));
  const kept = keepPlaying(atZero, {
    playerId: "p1",
    reasons: [{ type: "life" }],
  });
  expect(kept.putAside).toHaveLength(1);

  // Up to 1 life, and down again because of a commander.
  const tapped = tapInTurn(kept, life(1), damageFrom("p2-c1"));
  expect(tapped.putAside).toHaveLength(1);
  expect(addAllTaps(tapped).putAside).toEqual([]);
});

/** "p2" reaches 0 life, and a second later "p1", who is earlier in the list. */
const twoAtZero = tapAll(newState, ["p2", -40, 0], ["p1", -40, 1000]);

test("an open question stays about the same player until it is answered", () => {
  const first = addFinishedTaps(twoAtZero, START + 1500);
  expect(first.outQuestion?.playerId).toBe("p2");
  const open = addFinishedTaps(first, START + 2500);
  expect(changes(open)).toHaveLength(2);
  expect(open.outQuestion?.playerId).toBe("p2");

  // Also when both groups are added at once.
  expect(addAllTaps(twoAtZero).outQuestion?.playerId).toBe("p2");

  const kept = keepPlaying(open, {
    playerId: "p2",
    reasons: [{ type: "life" }],
  });
  expect(kept.outQuestion?.playerId).toBe("p1");
  const out = goOut(open, sampleElimination({ playerId: "p2" }));
  expect(out.outQuestion?.playerId).toBe("p1");
});

test("undo closes the question when it takes its reason back", () => {
  const twoAtZeroAtOnce = addAllTaps(twoAtZero);
  // The last change was that of "p1", so "p2" is still asked about.
  const once = undo(twoAtZeroAtOnce);
  expect(once.outQuestion?.playerId).toBe("p2");
  expect(undo(once).outQuestion).toBeUndefined();
});

test("'Keep playing' does not put aside a reason that was not on the screen", () => {
  const open = addAllTaps(twoAtZero);
  const shown = { playerId: "p2", reasons: [{ type: "life" }] } as const;
  const tenPoison = samplePoisonChange({ playerId: "p2", amount: 10 });
  const more = addAllTaps(tapInTurn(open, tenPoison));

  const kept = keepPlaying(more, shown);
  expect(kept.outQuestion).toEqual({
    playerId: "p2",
    reasons: [{ type: "life" }, { type: "poison" }],
  });
});

/** Three players, of whom "p1" goes out first and then "p2". "p3" is left. */
const threePlayers = startGameState(
  expectGame(createGame(sampleNewGame({ players: samplePlayers(3) }))),
);
const p1Out = sampleElimination({ id: "p1-out", playerId: "p1" });
const p2Out = sampleElimination({ id: "p2-out", playerId: "p2" });
const twoLeft = goOut(threePlayers, p1Out);
const oneLeft = goOut(twoLeft, p2Out);
const p3Wins = sampleWin({ id: "end", winnerId: "p3" });
const draw = sampleDraw({ id: "end" });

test("the winner is asked about when one player is left", () => {
  expect(threePlayers.winnerQuestion).toBeUndefined();
  expect(twoLeft.winnerQuestion).toBeUndefined();
  expect(oneLeft.winnerQuestion).toBe("p3");
  expect(oneLeft.outQuestion).toBeUndefined();

  // Also when that player is at a limit. Nobody else can be asked about.
  const lastAtZero = addAllTaps(tapAll(oneLeft, ["p3", -40, 0]));
  expect(lastAtZero.winnerQuestion).toBe("p3");
  expect(lastAtZero.outQuestion).toBeUndefined();
});

test("after 'Keep playing' the winner is not asked about again", () => {
  const kept = putWinnerAside(oneLeft);
  expect(kept.winnerQuestion).toBeUndefined();

  const changed = addAllTaps(tapAll(kept, ["p3", -40, 0]));
  expect(changes(changed)).toHaveLength(3);
  expect(changed.winnerQuestion).toBeUndefined();
  expect(undo(changed).winnerQuestion).toBeUndefined();
});

test("the winner is asked about again when someone came back and went out", () => {
  const cameBack = undo(putWinnerAside(oneLeft));
  expect(cameBack.winnerQuestion).toBeUndefined();
  expect(goOut(cameBack, p2Out).winnerQuestion).toBe("p3");

  // It can be another player this time.
  const p3Out = sampleConcession({ id: "p3-out", playerId: "p3" });
  expect(goOut(cameBack, p3Out).winnerQuestion).toBe("p2");
});

test.each([p3Wins, draw])(
  "undoing a $result does not ask about the winner, until someone goes out again",
  (end) => {
    const ended = endGame(oneLeft, end);
    expect(ended.game.events.at(-1)).toEqual(end);
    expect(ended.winnerQuestion).toBeUndefined();

    const undone = undo(ended);
    expect(undone.game).toEqual(oneLeft.game);
    expect(undone.undoneEvent).toEqual(end);
    expect(undone.winnerQuestion).toBeUndefined();

    expect(goOut(undo(undone), p2Out).winnerQuestion).toBe("p3");
  },
);

test("undoing an early end does not keep the winner from being asked about", () => {
  const undone = undo(endGame(twoLeft, p3Wins));

  expect(undone.winnerQuestion).toBeUndefined();
  expect(goOut(undone, p2Out).winnerQuestion).toBe("p3");
});

test("ending the game adds the waiting taps first, and later ones are ignored", () => {
  const tapped = tapAll(twoLeft, ["p2", -40, 0], ["p3", 1, 100]);
  const ended = endGame(tapped, p3Wins);

  expect(ended.game.events.slice(1).map(({ id }) => id)).toEqual([
    "tap-p2-0",
    "tap-p3-100",
    "end",
  ]);
  expect(ended.waitingTaps).toEqual([]);
  // "p2" has reached a limit, but the game is over.
  expect(ended.outQuestion).toBeUndefined();
  expect(ended.outEvent).toBeUndefined();

  expect(tapAll(ended, ["p3", 1, 200])).toBe(ended);
  expect(endGame(ended, { ...draw, id: "again" }).game).toBe(ended.game);

  // The taps were a change of their own, so that player is asked about now.
  const undone = undo(ended);
  expect(undone.game.events).toEqual(ended.game.events.slice(0, -1));
  expect(undone.outQuestion?.playerId).toBe("p2");
});

test("ending and undoing the end remembers what was put aside", () => {
  const atZero = addAllTaps(tapAll(threePlayers, ["p1", -40, 0]));
  const kept = keepPlaying(atZero, {
    playerId: "p1",
    reasons: [{ type: "life" }],
  });

  expect(undo(endGame(kept, draw)).outQuestion).toBeUndefined();
});

/** Saved and loaded again. JSON shows that nothing gets lost on the way. */
function reload(state: GameState): GameState {
  return restoreGameState(
    JSON.parse(JSON.stringify(toSavedGame(state))) as SavedGame,
  );
}

test("waiting taps are saved as events, and go on waiting on the screen", () => {
  const tapped = tapAll(newState, ["p1", -1, 0], ["p2", 1, 50], ["p1", -1, 90]);
  const before = structuredClone(tapped);
  expect(toSavedGame(tapped).game).toEqual(addAllTaps(tapped).game);
  expect(changes(reload(tapped))).toEqual([
    ["p2", 1, 50],
    ["p1", -2, 90],
  ]);
  expect(tapped).toEqual(before);

  // The group goes on, and what is saved next has it once.
  const more = tapAll(tapped, ["p1", -1, 200]);
  expect(changes(reload(more))).toEqual([
    ["p2", 1, 50],
    ["p1", -3, 200],
  ]);
  // Saving first changes nothing: the group ends as the same event.
  expect(toSavedGame(addAllTaps(more))).toEqual(toSavedGame(more));
  expect(changes(reload(undo(more)))).toEqual([["p2", 1, 50]]);
});

test("a restored game asks an open question again, but not an answered one", () => {
  const atZero = tapAll(threePlayers, ["p1", -40, 0]);
  const asked = reload(atZero);
  expect(asked.outQuestion?.playerId).toBe("p1");

  const kept = reload(
    keepPlaying(asked, { playerId: "p1", reasons: [{ type: "life" }] }),
  );
  expect(kept.outQuestion).toBeUndefined();
  // As without a reload: a new reason is asked, and one that came back.
  const tenPoison = samplePoisonChange({ playerId: "p1", amount: 10 });
  expect(addAllTaps(tapInTurn(kept, tenPoison)).outQuestion).toBeDefined();
  const cameBack = addAllTaps(tapInTurn(kept, life(1)));
  expect(undo(cameBack).outQuestion?.playerId).toBe("p1");
});

test("a restored game remembers the answer about the winner", () => {
  expect(reload(oneLeft).winnerQuestion).toBe("p3");

  const kept = reload(putWinnerAside(oneLeft));
  expect(kept.winnerQuestion).toBeUndefined();
  expect(goOut(undo(kept), p2Out).winnerQuestion).toBe("p3");
});

test("a note changes nothing else, and undo never changes the note", () => {
  const ended = endGame(tapAll(newState, ["p1", -3, 0]), p3Wins);
  const withNote = changeNote(ended, "Line 1\nLine 2");
  expect(withNote).toStrictEqual({ ...ended, note: "Line 1\nLine 2" });

  const undone = undo(withNote);
  expect(undone).toStrictEqual({ ...undo(ended), note: "Line 1\nLine 2" });
  const endedAgain = reload(endGame(undo(undone), draw));
  expect(endedAgain.note).toBe("Line 1\nLine 2");
});

test("a note keeps the waiting taps and an open question", () => {
  const waiting = tapAll(twoAtZero, ["p3", -1, 2000]);
  const withNote = changeNote(waiting, "Hello");
  expect(withNote).toStrictEqual({ ...waiting, note: "Hello" });
});

test("without a note, a game is saved as before notes existed", () => {
  const before = toSavedGame(newState);
  expect(Object.keys(before)).toEqual(["game", "putAside", "winnerPutAside"]);
  const emptied = changeNote(changeNote(newState, "x"), "");
  expect(toSavedGame(emptied)).toStrictEqual(before);
  // So opening and closing it does not write it again: gameSaver.ts compares the text.
  const withNote = toSavedGame(changeNote(newState, "x"));
  for (const saved of [before, withNote]) {
    const restored = toSavedGame(restoreGameState(saved));
    expect(JSON.stringify(restored)).toBe(JSON.stringify(saved));
  }
});

test("a note that is too long is cut before it is saved", () => {
  const { note } = toSavedGame(changeNote(newState, "x".repeat(501)));
  expect(note).toBe("x".repeat(500));
});
