import { assertNever } from "./assertNever";
import { poisonOf } from "./calculatePoison";
import { isEmptyId, isValidTime, isWholeNumber } from "./checks";
import type { Game, GameEvent } from "./game";
import type { RefusalReason } from "./gameResult";
import { findGameEnd, isOut, playersStillIn } from "./gameStatus";

/**
 * Returns the first reason to refuse the event, or undefined when it can be
 * added. The most general reason comes first: the game, then the event itself,
 * then its player, then the rules of its type.
 */
export function findEventProblem(
  game: Game,
  event: GameEvent,
): RefusalReason | undefined {
  if (findGameEnd(game)) return "game-ended";
  return (
    findIdOrTimeProblem(game, event) ??
    findPlayerProblem(game, event) ??
    findProblemOfType(game, event)
  );
}

/** Times may go backwards, because the clock of a phone can be changed. */
function findIdOrTimeProblem(
  game: Game,
  event: GameEvent,
): RefusalReason | undefined {
  if (isEmptyId(event.id)) return "empty-id";
  if (game.events.some(({ id }) => id === event.id)) return "duplicate-id";
  if (!isValidTime(event.time)) return "invalid-time";
  return undefined;
}

/** The player of an event, or the winner, must still be in the game. */
function findPlayerProblem(
  game: Game,
  event: GameEvent,
): RefusalReason | undefined {
  const playerId = playerIdOf(event);
  if (playerId === undefined) return undefined;

  if (!game.players.some(({ id }) => id === playerId)) return "unknown-player";
  return isOut(game, playerId) ? "player-out" : undefined;
}

/** A draw is the only event that is not about one player. */
function playerIdOf(event: GameEvent): string | undefined {
  if (event.type !== "game-end") return event.playerId;
  return event.result === "win" ? event.winnerId : undefined;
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
      // The commander's own player may be out: an opponent can control it.
      if (!hasCommander(game, event.commanderId)) return "unknown-commander";
      return isDamage(event.amount) ? undefined : "invalid-amount";

    case "poison-change":
      if (!isChange(event.amount)) return "invalid-amount";
      return poisonOf(game, event.playerId) + event.amount < 0
        ? "poison-below-zero"
        : undefined;

    case "elimination":
    case "concession":
      // Otherwise the order of the taps would decide who comes first.
      return playersStillIn(game).length === 1 ? "last-player" : undefined;

    case "game-end":
      return undefined;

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
