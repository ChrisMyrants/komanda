import type { Game } from "./game";
import type { GameResult } from "./gameResult";

/**
 * Returns a new game without the last event added, or says that there is
 * nothing to undo. The game passed in never changes.
 *
 * Totals are calculated from the events, so removing the event is enough to
 * bring them back. That is why the type of the event does not matter here.
 */
export function undoLastEvent(game: Game): GameResult {
  if (game.events.length === 0) return { ok: false, reason: "nothing-to-undo" };

  return { ok: true, game: { ...game, events: game.events.slice(0, -1) } };
}
