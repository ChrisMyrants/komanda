import { isEmptyId, isValidTime, isWholeNumber } from "./checks";
import type { Game, GameEvent } from "./game";
import type { GameResult, RefusalReason } from "./gameResult";

/**
 * Returns a new game with the event at the end of its list, or says why the
 * event is refused. The game passed in never changes.
 */
export function addEvent(game: Game, event: GameEvent): GameResult {
  const reason = findProblem(game, event);
  if (reason) return { ok: false, reason };

  // The event is copied, so that changing the original later cannot change
  // the game.
  return {
    ok: true,
    game: { ...game, events: [...game.events, { ...event }] },
  };
}

/**
 * Returns the first problem found, or undefined when the event is valid.
 * Times may go backwards, because the clock of a phone can be changed.
 */
function findProblem(game: Game, event: GameEvent): RefusalReason | undefined {
  if (isEmptyId(event.id)) return "empty-id";
  if (game.events.some(({ id }) => id === event.id)) return "duplicate-id";
  if (!isValidTime(event.time)) return "invalid-time";
  if (!game.players.some(({ id }) => id === event.playerId)) {
    return "unknown-player";
  }
  if (!isWholeNumber(event.amount) || event.amount === 0) {
    return "invalid-amount";
  }
  return undefined;
}
