import { assertNever } from "../game/assertNever";
import type { HistoryEntry } from "../game/calculateHistory";
import type { Game, GameEvent } from "../game/game";

/** Says what happened, such as "Anna loses 3". */
export function describeEvent(game: Game, event: GameEvent): string {
  switch (event.type) {
    case "life-change":
      return `${playerName(game, event.playerId)} ${
        event.amount < 0 ? `loses ${-event.amount}` : `gains ${event.amount}`
      }`;
    case "commander-damage":
      return `${playerName(game, event.playerId)} takes ${event.amount} from ${commanderName(game, event.commanderId)}`;
    case "poison-change":
      return `${playerName(game, event.playerId)} ${
        event.amount < 0
          ? `loses ${-event.amount} poison`
          : `gets ${event.amount} poison`
      }`;
    case "elimination":
      return `${playerName(game, event.playerId)} is eliminated`;
    case "concession":
      return `${playerName(game, event.playerId)} concedes`;
    case "game-end":
      return event.result === "win"
        ? `${playerName(game, event.winnerId)} wins the game`
        : "The game ends in a draw";
    default:
      return assertNever(event);
  }
}

/** Adds the total after the event, such as "Anna loses 3, now at 37". */
export function describeEntry(
  game: Game,
  { event, totals }: HistoryEntry,
): string {
  const words = describeEvent(game, event);
  switch (event.type) {
    case "life-change":
    case "commander-damage":
      return `${words}, now at ${totals.life.get(event.playerId)}`;
    case "poison-change":
      return `${words}, now at ${totals.poison.get(event.playerId)}`;
    case "elimination":
    case "concession":
    case "game-end":
      return words;
    default:
      return assertNever(event);
  }
}

/** Writes a waiting sum with its sign, such as "+2" or "-7". */
export function signed(amount: number): string {
  return amount > 0 ? `+${amount}` : String(amount);
}

function playerName(game: Game, playerId: string): string | undefined {
  return game.players.find(({ id }) => id === playerId)?.name;
}

function commanderName(game: Game, commanderId: string): string | undefined {
  return game.players
    .flatMap(({ commanders }) => commanders)
    .find(({ id }) => id === commanderId)?.name;
}
