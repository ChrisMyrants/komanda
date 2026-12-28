import { describe, expect, test } from "vitest";
import {
  calculateEliminationSuggestions,
  calculateLimitsReached,
  type EliminationReason,
} from "./calculateEliminationSuggestions";
import { calculateSuggestedWinner } from "./calculateSuggestedWinner";
import { createGame } from "./createGame";
import type { GameEvent } from "./game";
import {
  addAll,
  expectGame,
  sampleCommanderDamage,
  sampleConcession,
  sampleDraw,
  sampleElimination,
  sampleLifeChange,
  sampleNewGame,
  samplePlayers,
  samplePlayersWithTwoCommanders,
  samplePoisonChange,
  sampleWin,
} from "./testGame";
import { undoLastEvent } from "./undoLastEvent";

/** Six players with two commanders each, and a starting life of 40. */
const newGame = expectGame(
  createGame(sampleNewGame({ players: samplePlayersWithTwoCommanders(6) })),
);

function suggestionsAfter(...events: GameEvent[]) {
  return calculateEliminationSuggestions(addAll(newGame, ...events));
}

/** What is expected when only "p1" is suggested. */
function onlyP1(...reasons: EliminationReason[]) {
  return [{ playerId: "p1", reasons }];
}

function damageFrom(...commanderIds: string[]): EliminationReason {
  return { type: "commander-damage", commanderIds };
}

test("suggests nobody in a new game", () => {
  expect(suggestionsAfter()).toEqual([]);
});

describe("limits", () => {
  test.each([
    { life: 1, expected: [] },
    { life: 0, expected: onlyP1({ type: "life" }) },
    { life: -1, expected: onlyP1({ type: "life" }) },
  ])("life $life", ({ life, expected }) => {
    expect(suggestionsAfter(sampleLifeChange({ amount: life - 40 }))).toEqual(
      expected,
    );
  });

  test.each([
    { damage: 20, expected: [] },
    { damage: 21, expected: onlyP1(damageFrom("p2-c1")) },
    { damage: 22, expected: onlyP1(damageFrom("p2-c1")) },
  ])("$damage damage from one commander", ({ damage, expected }) => {
    expect(
      suggestionsAfter(
        sampleCommanderDamage({ amount: 19 }),
        sampleCommanderDamage({ amount: damage - 19 }),
      ),
    ).toEqual(expected);
  });

  test.each([
    { poison: 9, expected: [] },
    { poison: 10, expected: onlyP1({ type: "poison" }) },
    { poison: 11, expected: onlyP1({ type: "poison" }) },
  ])("$poison poison", ({ poison, expected }) => {
    expect(suggestionsAfter(samplePoisonChange({ amount: poison }))).toEqual(
      expected,
    );
  });
});

test.each([
  { owners: "two players", first: "p2-c1", second: "p3-c1" },
  { owners: "the same player", first: "p2-c1", second: "p2-c2" },
])(
  "21 damage split over commanders of $owners is no reason",
  ({ first, second }) => {
    expect(
      suggestionsAfter(
        sampleCommanderDamage({ commanderId: first, amount: 11 }),
        sampleCommanderDamage({ commanderId: second, amount: 10 }),
      ),
    ).toEqual([]);
  },
);

test("gives all three reasons at once", () => {
  expect(
    suggestionsAfter(
      sampleCommanderDamage({ amount: 21 }),
      sampleLifeChange({ amount: -19 }),
      samplePoisonChange({ amount: 10 }),
    ),
  ).toEqual(onlyP1({ type: "life" }, damageFrom("p2-c1"), { type: "poison" }));
});

test("names every commander that dealt 21 or more, and no other", () => {
  expect(
    suggestionsAfter(
      sampleLifeChange({ amount: 60 }),
      sampleCommanderDamage({ commanderId: "p2-c1", amount: 21 }),
      sampleCommanderDamage({ commanderId: "p3-c1", amount: 20 }),
      sampleCommanderDamage({ commanderId: "p4-c2", amount: 25 }),
    ),
  ).toEqual(onlyP1(damageFrom("p2-c1", "p4-c2")));
});

test("suggests two players at once, each with their own reason", () => {
  expect(
    suggestionsAfter(
      samplePoisonChange({ playerId: "p6", amount: 10 }),
      sampleLifeChange({ playerId: "p2", amount: -40 }),
    ),
  ).toEqual([
    { playerId: "p2", reasons: [{ type: "life" }] },
    { playerId: "p6", reasons: [{ type: "poison" }] },
  ]);
});

describe("a suggestion goes away", () => {
  test("when life goes above 0 again", () => {
    expect(
      suggestionsAfter(
        sampleLifeChange({ amount: -40 }),
        sampleLifeChange({ amount: 1 }),
      ),
    ).toEqual([]);
  });

  test("when poison goes below 10 again", () => {
    expect(
      suggestionsAfter(
        samplePoisonChange({ amount: 10 }),
        samplePoisonChange({ amount: -1 }),
      ),
    ).toEqual([]);
  });

  test.each([sampleElimination(), sampleConcession()])(
    "when the player is out by $type, and others stay suggested",
    (event) => {
      expect(
        suggestionsAfter(
          sampleLifeChange({ playerId: "p1", amount: -40 }),
          sampleLifeChange({ playerId: "p2", amount: -40 }),
          event,
        ),
      ).toEqual([{ playerId: "p2", reasons: [{ type: "life" }] }]);
    },
  );

  test.each([sampleWin(), sampleDraw()])(
    "when the game has ended with a $result",
    (event) => {
      expect(
        suggestionsAfter(sampleLifeChange({ amount: -40 }), event),
      ).toEqual([]);
    },
  );

  test("when the player is the last one left, until that is undone", () => {
    const twoPlayers = expectGame(
      createGame(sampleNewGame({ players: samplePlayers(2) })),
    );
    const bothLosing = [
      sampleLifeChange({ playerId: "p1", amount: -40 }),
      samplePoisonChange({ playerId: "p2", amount: 10 }),
    ];
    const bothSuggested = [
      { playerId: "p1", reasons: [{ type: "life" }] },
      { playerId: "p2", reasons: [{ type: "poison" }] },
    ];

    const twoLeft = addAll(twoPlayers, ...bothLosing);
    expect(calculateEliminationSuggestions(twoLeft)).toEqual(bothSuggested);
    expect(calculateSuggestedWinner(twoLeft)).toBeUndefined();

    const oneLeft = addAll(
      twoPlayers,
      ...bothLosing,
      sampleElimination({ playerId: "p1" }),
    );
    expect(calculateEliminationSuggestions(oneLeft)).toEqual([]);
    expect(calculateSuggestedWinner(oneLeft)).toBe("p2");

    const undone = expectGame(undoLastEvent(oneLeft));
    expect(calculateEliminationSuggestions(undone)).toEqual(bothSuggested);
    expect(calculateSuggestedWinner(undone)).toBeUndefined();
  });
});

test("a limit stays reached for a player who is out, and for the last one", () => {
  const twoPlayers = expectGame(
    createGame(sampleNewGame({ players: samplePlayers(2) })),
  );
  const game = addAll(
    twoPlayers,
    sampleLifeChange({ playerId: "p1", amount: -40 }),
    samplePoisonChange({ playerId: "p2", amount: 10 }),
    sampleElimination({ playerId: "p1" }),
  );

  expect(calculateEliminationSuggestions(game)).toEqual([]);
  expect(calculateLimitsReached(game)).toEqual([
    { playerId: "p1", reasons: [{ type: "life" }] },
    { playerId: "p2", reasons: [{ type: "poison" }] },
  ]);
});
