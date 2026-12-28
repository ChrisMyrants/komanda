import { findEventProblem } from "./findEventProblem";
import type { Game, GameEvent } from "./game";
import type { GameResult } from "./gameResult";

/**
 * Returns a new game with the event at the end of its list, or says why the
 * event is refused. The game passed in never changes.
 */
export function addEvent(game: Game, event: GameEvent): GameResult {
  const reason = findEventProblem(game, event);
  if (reason) return { ok: false, reason };

  // The event is copied, so that changing the original later cannot change
  // the game.
  return {
    ok: true,
    game: { ...game, events: [...game.events, { ...event }] },
  };
}
