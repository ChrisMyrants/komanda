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
  const commanders = game.players.flatMap((player) => player.commanders);
  const noDamage = () => new Map(commanders.map(({ id }) => [id, 0]));
  const damage = new Map(game.players.map(({ id }) => [id, noDamage()]));

  // The events are read only once, because the history does this work again for
  // every event of a long game.
  for (const event of game.events) {
    if (event.type !== "commander-damage") continue;
    const taken = damage.get(event.playerId);
    const before = taken?.get(event.commanderId) ?? 0;
    taken?.set(event.commanderId, before + event.amount);
  }
  return damage;
}
