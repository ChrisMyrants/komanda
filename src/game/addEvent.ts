import { assertNever } from "./assertNever";
import { isEmptyId, isValidTime, isWholeNumber } from "./checks";
import { poisonOf } from "./calculatePoison";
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
  return findProblemOfType(game, event);
}

/**
 * Checks the rules that are different for each type of event. The rules they
 * share, such as a known player, are already checked.
 */
function findProblemOfType(
  game: Game,
  event: GameEvent,
): RefusalReason | undefined {
  switch (event.type) {
    case "life-change":
      return isChange(event.amount) ? undefined : "invalid-amount";

    case "commander-damage":
      if (!hasCommander(game, event.commanderId)) return "unknown-commander";
      return isDamage(event.amount) ? undefined : "invalid-amount";

    case "poison-change":
      if (!isChange(event.amount)) return "invalid-amount";
      return poisonOf(game, event.playerId) + event.amount < 0
        ? "poison-below-zero"
        : undefined;

    default:
      return assertNever(event);
  }
}

/** A change goes up or down, so only 0 makes no sense. */
function isChange(amount: number): boolean {
  return isWholeNumber(amount) && amount !== 0;
}

function isDamage(amount: number): boolean {
  return isWholeNumber(amount) && amount >= 1;
}

function hasCommander(game: Game, commanderId: string): boolean {
  return game.players.some(({ commanders }) =>
    commanders.some(({ id }) => id === commanderId),
  );
}
