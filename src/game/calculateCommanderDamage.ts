import type { Game } from "./game";

/** The damage one player has taken from each commander, by commander ID. */
export type DamageByCommander = ReadonlyMap<string, number>;

/**
 * Works out the commander damage every player has taken, by player ID and then
 * by commander ID. Every commander in the game is there, with 0 if it dealt no
 * damage. The player's own commanders are there too.
 */
export function calculateCommanderDamage(
  game: Game,
): ReadonlyMap<string, DamageByCommander> {
  return new Map(
    game.players.map((player) => [player.id, damageTakenBy(game, player.id)]),
  );
}

function damageTakenBy(game: Game, playerId: string): DamageByCommander {
  const commanders = game.players.flatMap((player) => player.commanders);
  return new Map(
    commanders.map(({ id }) => [id, damageBetween(game, id, playerId)]),
  );
}

function damageBetween(
  game: Game,
  commanderId: string,
  playerId: string,
): number {
  return game.events
    .filter((event) => event.type === "commander-damage")
    .filter(
      (event) =>
        event.commanderId === commanderId && event.playerId === playerId,
    )
    .reduce((total, event) => total + event.amount, 0);
}
