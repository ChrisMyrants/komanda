import type { Game } from "./game";
import { findGameEnd, playersStillIn } from "./gameStatus";

/**
 * Returns the ID of the last player in the game. It is undefined while more
 * players are left, and after the end, when there is nothing left to suggest.
 */
export function calculateSuggestedWinner(game: Game): string | undefined {
  if (findGameEnd(game)) return undefined;

  const players = playersStillIn(game);
  return players.length === 1 ? players[0].id : undefined;
}
