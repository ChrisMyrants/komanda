import { expect, test } from "vitest";
import { createGame } from "../game/createGame";
import type { Game, GameEvent } from "../game/game";
import {
  addAll,
  expectGame,
  sampleCommanderDamage,
  sampleElimination,
  sampleLifeChange,
  sampleNewGame,
  samplePlayers,
  samplePoisonChange,
} from "../game/testGame";
import { undoLastEvent } from "../game/undoLastEvent";
import {
  findOutQuestion,
  forgetGoneReasons,
  putReasonsAside,
  type ReasonKey,
} from "./putAside";

const newGame = expectGame(
  createGame(sampleNewGame({ startingLife: 100, players: samplePlayers(3) })),
);

const life = (amount: number, playerId = "p1") =>
  sampleLifeChange({ amount, playerId });
const damage = (commanderId: string) =>
  sampleCommanderDamage({ commanderId, amount: 21 });
const poison = samplePoisonChange({ amount: 10 });

function gameAfter(...events: GameEvent[]) {
  return addAll(newGame, ...events);
}

/** Answers "Keep playing" to the question that this game asks. */
function keepPlaying(game: Game, putAside: readonly ReasonKey[] = []) {
  const question = findOutQuestion(game, putAside);
  if (!question) throw new Error("Nothing is asked");
  return putReasonsAside(putAside, question);
}

test("asks for a new reason, and not when it was put aside", () => {
  expect(findOutQuestion(newGame, [])).toBeUndefined();

  const game = gameAfter(life(-100));
  expect(findOutQuestion(game, [])).toEqual({
    playerId: "p1",
    reasons: [{ type: "life" }],
  });
  const putAside = keepPlaying(game);
  expect(findOutQuestion(game, putAside)).toBeUndefined();

  const lower = gameAfter(life(-100), life(-5));
  const still = forgetGoneReasons(putAside, lower);
  expect(findOutQuestion(lower, still)).toBeUndefined();
});

test("asks again for another reason, and names every reason", () => {
  const putAside = keepPlaying(gameAfter(life(-100)));
  const game = gameAfter(life(-100), poison);

  expect(findOutQuestion(game, putAside)?.reasons).toEqual([
    { type: "life" },
    { type: "poison" },
  ]);
  const both = keepPlaying(game, putAside);
  expect(findOutQuestion(game, both)).toBeUndefined();
});

test("another commander is a new reason", () => {
  const putAside = keepPlaying(gameAfter(damage("p2-c1")));
  const game = gameAfter(damage("p2-c1"), damage("p3-c1"));

  expect(findOutQuestion(game, putAside)?.reasons).toEqual([
    { type: "commander-damage", commanderIds: ["p2-c1", "p3-c1"] },
  ]);
  expect(findOutQuestion(game, keepPlaying(game, putAside))).toBeUndefined();
});

test("asks again when a reason went away and came back", () => {
  const putAside = keepPlaying(gameAfter(life(-100)));
  const better = gameAfter(life(-100), life(1));
  const afterwards = forgetGoneReasons(putAside, better);
  expect(findOutQuestion(better, afterwards)).toBeUndefined();

  const back = gameAfter(life(-100), life(1), life(-1));
  expect(findOutQuestion(back, afterwards)?.playerId).toBe("p1");
});

test("asks about several players in turn, each with their own answer", () => {
  const game = gameAfter(life(-100, "p3"), life(-100, "p1"));
  expect(findOutQuestion(game, [])?.playerId).toBe("p1");

  const first = keepPlaying(game);
  expect(findOutQuestion(game, first)?.playerId).toBe("p3");
  expect(findOutQuestion(game, keepPlaying(game, first))).toBeUndefined();
});

test("the question stays about the same player while a reason is left", () => {
  const both = gameAfter(life(-100, "p2"), life(-100, "p1"));
  expect(findOutQuestion(both, [], "p2")?.playerId).toBe("p2");

  // A new reason joins the question, and the first one goes away.
  const poisonOfP2 = samplePoisonChange({ playerId: "p2", amount: 10 });
  const moreForP2 = gameAfter(life(-100, "p2"), life(-100, "p1"), poisonOfP2);
  expect(findOutQuestion(moreForP2, [], "p2")).toEqual({
    playerId: "p2",
    reasons: [{ type: "life" }, { type: "poison" }],
  });
  const lessForP2 = gameAfter(...moreForP2.events, life(1, "p2"));
  expect(findOutQuestion(lessForP2, [], "p2")).toEqual({
    playerId: "p2",
    reasons: [{ type: "poison" }],
  });
});

test("the question goes on to the next player when no reason is left", () => {
  const better = gameAfter(life(-100, "p2"), life(-100, "p1"), life(1, "p2"));
  expect(findOutQuestion(better, [], "p2")?.playerId).toBe("p1");

  const out = sampleElimination({ playerId: "p2" });
  const wentOut = gameAfter(life(-100, "p2"), life(-100, "p1"), out);
  expect(findOutQuestion(wentOut, [], "p2")?.playerId).toBe("p1");
});

test("undoing that someone went out does not ask again", () => {
  const atZero = gameAfter(life(-100, "p1"), life(-100, "p2"));
  const putAside = keepPlaying(atZero, keepPlaying(atZero));

  // One player is left, so nobody is suggested, but the reasons still apply.
  const outs = [
    sampleElimination({ playerId: "p2" }),
    sampleElimination({ playerId: "p3" }),
  ];
  const lastLeft = gameAfter(life(-100, "p1"), life(-100, "p2"), ...outs);
  expect(findOutQuestion(lastLeft, [])).toBeUndefined();

  const afterwards = forgetGoneReasons(putAside, lastLeft);
  const undone = expectGame(undoLastEvent(expectGame(undoLastEvent(lastLeft))));
  expect(
    findOutQuestion(undone, forgetGoneReasons(afterwards, undone)),
  ).toBeUndefined();
});
