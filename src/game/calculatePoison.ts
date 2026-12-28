import type { Game } from "./game";

/** Works out the poison counters of every player, by player ID. */
export function calculatePoison(game: Game): ReadonlyMap<string, number> {
  return new Map(
    game.players.map((player) => [player.id, poisonOf(game, player.id)]),
  );
}

/** Works out the poison counters of one player. */
export function poisonOf(game: Game, playerId: string): number {
  return game.events
    .filter((event) => event.type === "poison-change")
    .filter((event) => event.playerId === playerId)
    .reduce((total, event) => total + event.amount, 0);
}
