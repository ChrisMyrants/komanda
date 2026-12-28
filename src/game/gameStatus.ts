import type { Game, GameEndEvent, Player } from "./game";

/** Who is still in the game, who is out, and whether the game has ended. */

/** The IDs of the players who are out. The first one out comes first. */
export function playerIdsOut(game: Game): readonly string[] {
  return game.events
    .filter(
      (event) => event.type === "elimination" || event.type === "concession",
    )
    .map(({ playerId }) => playerId);
}

export function isOut(game: Game, playerId: string): boolean {
  return playerIdsOut(game).includes(playerId);
}

/** The players who are not out, in the order of the game's list of players. */
export function playersStillIn(game: Game): readonly Player[] {
  return game.players.filter(({ id }) => !isOut(game, id));
}

/**
 * Whether a player can still go out. The last one cannot: otherwise the order of
 * the taps would decide who comes first.
 */
export function canSomeoneGoOut(game: Game): boolean {
  return playersStillIn(game).length > 1;
}

/** The event that ended the game, or undefined while it is still running. */
export function findGameEnd(game: Game): GameEndEvent | undefined {
  return game.events.find((event) => event.type === "game-end");
}
