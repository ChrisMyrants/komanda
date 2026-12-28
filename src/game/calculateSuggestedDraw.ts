import { calculateEliminationSuggestions } from "./calculateEliminationSuggestions";
import type { Game } from "./game";
import { playersStillIn } from "./gameStatus";

/**
 * Whether everyone who is still in the game has reached a limit, so that they
 * may all lose at the same time. It is false when one player is left, who is the
 * suggested winner instead, and after the end: then nobody is suggested.
 */
export function calculateSuggestedDraw(game: Game): boolean {
  const suggested = calculateEliminationSuggestions(game);
  return (
    suggested.length > 0 && suggested.length === playersStillIn(game).length
  );
}
