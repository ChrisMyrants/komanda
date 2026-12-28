import type { Game } from "./game";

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
    .filter((event) => event.playerId === playerId)
    .reduce((life, event) => life + event.amount, game.startingLife);
}
