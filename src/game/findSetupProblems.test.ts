import { describe, expect, test } from "vitest";
import { createGame } from "./createGame";
import { findSetupProblems } from "./findSetupProblems";
import type { SetupData, SetupProblem, SetupReason } from "./findSetupProblems";
import type { Player } from "./game";
import { sampleNewGame, samplePlayersWithTwoCommanders } from "./testGame";

/** Six players with two commanders each, and no problems. */
function sampleSetup() {
  const players: Player[] = samplePlayersWithTwoCommanders(6);
  return { players, firstPlayerId: "p1", startingLife: 40 };
}

/** The sample, where this player has another name. */
function withPlayerName(number: number, name: string) {
  const setup = sampleSetup();
  setup.players[number - 1] = { ...setup.players[number - 1], name };
  return setup;
}

/** The sample, where this commander, such as "p1-c2", has another name. */
function withCommanderName(commanderId: string, name: string) {
  const setup = sampleSetup();
  return {
    ...setup,
    players: setup.players.map((player) => ({
      ...player,
      commanders: player.commanders.map((commander) =>
        commander.id === commanderId ? { ...commander, name } : commander,
      ),
    })),
  };
}

/** Checks the list of problems, and that `createGame` refuses the same data. */
function expectProblems(
  setup: SetupData & { firstPlayerId: string },
  problems: SetupProblem[],
  firstReason: SetupReason = problems[0].reason,
) {
  expect(findSetupProblems(setup)).toEqual(problems);
  expect(createGame(sampleNewGame(setup))).toEqual({
    ok: false,
    reason: firstReason,
  });
}

function expectNoProblems(setup: SetupData & { firstPlayerId: string }) {
  expect(findSetupProblems(setup)).toEqual([]);
  expect(createGame(sampleNewGame(setup)).ok).toBe(true);
}

test("finds nothing in valid data, and createGame accepts it", () => {
  expectNoProblems(sampleSetup());
});

test("accepts two players with one commander each and a life of 1", () => {
  const players = sampleSetup()
    .players.slice(0, 2)
    .map((player) => ({ ...player, commanders: [player.commanders[0]] }));
  expectNoProblems({ players, firstPlayerId: "p2", startingLife: 1 });
});

describe.each([1, 6])("player %i of 6", (number) => {
  const playerId = `p${number}`;

  test.each(["", "  ", "\u200b"])("has the empty name '%s'", (name) => {
    expectProblems(withPlayerName(number, name), [
      { reason: "empty-player-name", playerId },
    ]);
  });

  test.each(["Player 3", " pLAYER  3 "])(
    "has the same name as player 3: '%s'",
    (name) => {
      const setup = withPlayerName(number, name);
      const problems = findSetupProblems(setup);
      const both = [playerId, "p3"].map((id) => ({
        reason: "duplicate-player-name",
        playerId: id,
      }));
      expect(problems).toHaveLength(2);
      expect(problems).toEqual(expect.arrayContaining(both));
      expectProblems(setup, problems, "duplicate-player-name");
    },
  );

  test.each(["c1", "c2"])("has a commander %s with an empty name", (suffix) => {
    const commanderId = `${playerId}-${suffix}`;
    for (const name of ["", "  ", "\u200b"]) {
      expectProblems(withCommanderName(commanderId, name), [
        { reason: "empty-commander-name", commanderId },
      ]);
    }
  });

  test.each(["Zoë", "Zoe\u0308", "\u{1f409}", "\u2764\ufe0f"])(
    "can use '%s' for the player and the commanders",
    (name) => {
      expectNoProblems(withPlayerName(number, name));
      expectNoProblems(withCommanderName(`${playerId}-c1`, name));
      expectNoProblems(withCommanderName(`${playerId}-c2`, name));
    },
  );
});

test.each([0, -1, 20.5, NaN, Infinity])(
  "refuses a starting life of %d",
  (startingLife) => {
    expectProblems({ ...sampleSetup(), startingLife }, [
      { reason: "invalid-starting-life" },
    ]);
  },
);

test.each(["p1", "p4", "p6"])("accepts that %s goes first", (firstPlayerId) => {
  expectNoProblems({ ...sampleSetup(), firstPlayerId });
});

test("refuses a game where nobody is chosen to go first", () => {
  expect(
    findSetupProblems({ ...sampleSetup(), firstPlayerId: undefined }),
  ).toEqual([{ reason: "unknown-player" }]);
});

test.each(["", "p7", "p1-c1"])(
  "refuses '%s' as the one who goes first, because it is no player",
  (firstPlayerId) => {
    expectProblems({ ...sampleSetup(), firstPlayerId }, [
      { reason: "unknown-player" },
    ]);
  },
);

test("marks the first and the last player when they share a name", () => {
  expectProblems(withPlayerName(6, "Player 1"), [
    { reason: "duplicate-player-name", playerId: "p1" },
    { reason: "duplicate-player-name", playerId: "p6" },
  ]);
});

test("reports several problems at once", () => {
  const { players } = sampleSetup();
  players[0] = { ...players[0], name: "" };
  players[1] = { ...players[1], name: "Player 5" };
  players[2] = {
    ...players[2],
    commanders: [players[2].commanders[0], { id: "p3-c2", name: "" }],
  };
  players[5] = {
    ...players[5],
    name: " ",
    commanders: [{ id: "p6-c1", name: "" }, players[5].commanders[1]],
  };

  expectProblems({ players, firstPlayerId: "p7", startingLife: 0 }, [
    { reason: "empty-player-name", playerId: "p1" },
    { reason: "empty-player-name", playerId: "p6" },
    { reason: "empty-commander-name", commanderId: "p3-c2" },
    { reason: "empty-commander-name", commanderId: "p6-c1" },
    { reason: "duplicate-player-name", playerId: "p2" },
    { reason: "duplicate-player-name", playerId: "p5" },
    { reason: "unknown-player" },
    { reason: "invalid-starting-life" },
  ]);
});
