import { assertNever } from "./assertNever";
import type { Game, PlayerEvent } from "./game";

/**
 * Works out the current life of every player, by player ID, from the starting
 * life and the events. The result can be 0 or less.
 */
export function calculateLife(game: Game): ReadonlyMap<string, number> {
  return new Map(
    game.players.map((player) => [player.id, lifeOf(game, player.id)]),
  );
}

function lifeOf(game: Game, playerId: string): number {
  return game.events
    .filter((event) => event.type !== "game-end")
    .filter((event) => event.playerId === playerId)
    .reduce((life, event) => life + lifeEffect(event), game.startingLife);
}

/** How much the event changes the life of its player. */
function lifeEffect(event: PlayerEvent): number {
  switch (event.type) {
    case "life-change":
      return event.amount;
    case "commander-damage":
      return -event.amount;
    case "poison-change":
    case "elimination":
    case "concession":
      return 0;
    default:
      return assertNever(event);
  }
}
