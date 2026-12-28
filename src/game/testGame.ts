import type { Game, LifeChangeEvent, Player } from "./game";
import type { GameResult } from "./gameResult";
import type { NewGame } from "./createGame";

/** Valid sample data for the tests. Each test changes only what it is about. */

/** Player 1 has the ID "p1", the name "Player 1" and the commander "p1-c1". */
export function samplePlayer(number: number): Player {
  const id = `p${number}`;
  return {
    id,
    name: `Player ${number}`,
    commanders: [{ id: `${id}-c1`, name: `Commander ${number}` }],
  };
}

export function samplePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, index) => samplePlayer(index + 1));
}

/**
 * A game with six players, the most there can be, so that a test can also look
 * at the players in the middle and at the end.
 */
export function sampleNewGame(changes: Partial<NewGame> = {}): NewGame {
  return {
    id: "game-1",
    startedAt: 1_800_000_000_000,
    players: samplePlayers(6),
    firstPlayerId: "p1",
    ...changes,
  };
}

export function sampleLifeChange(
  changes: Partial<LifeChangeEvent> = {},
): LifeChangeEvent {
  return {
    type: "life-change",
    id: "event-1",
    time: 1_800_000_060_000,
    playerId: "p1",
    amount: -3,
    ...changes,
  };
}

/** Returns the game, or fails the test if the data was refused. */
export function expectGame(result: GameResult): Game {
  if (!result.ok) throw new Error(`Refused: ${result.reason}`);
  return result.game;
}
