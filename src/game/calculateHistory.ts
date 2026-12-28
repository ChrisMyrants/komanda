import { calculateTotals, type Totals } from "./calculateTotals";
import type { Game, GameEvent } from "./game";

/** One event, and the totals of every player right after it. */
export interface HistoryEntry {
  readonly event: GameEvent;
  readonly totals: Totals;
}

/**
 * Lists everything that happened, in the order it was added. The time of the
 * events does not matter, because the clock of a phone can be changed.
 */
export function calculateHistory(game: Game): readonly HistoryEntry[] {
  return game.events.map((event, index) => ({
    event,
    totals: calculateTotals(gameAfter(game, index + 1)),
  }));
}

/** The game as it was when it had only its first events. */
function gameAfter(game: Game, eventCount: number): Game {
  return { ...game, events: game.events.slice(0, eventCount) };
}
