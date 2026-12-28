import type { Game, GameEndEvent } from "./game";
import { findGameEnd, playerIdsOut, playersStillIn } from "./gameStatus";

export interface Standing {
  readonly playerId: string;
  /** 1 is the best. Players who share a place have the same number. */
  readonly place: number;
}

/**
 * Lists every player with their final place, from first to last. It is
 * undefined until the game has ended.
 */
export function calculateStandings(
  game: Game,
): readonly Standing[] | undefined {
  const end = findGameEnd(game);
  if (!end) return undefined;

  const groups = groupsByPlace(game, end);
  return groups.flatMap((group, index) => {
    // Counting players, not groups, skips numbers after a shared place.
    const playersAhead = groups.slice(0, index).flat().length;
    return group.map((playerId) => ({ playerId, place: playersAhead + 1 }));
  });
}

/** Groups the player IDs from first to last. Each group shares one place. */
function groupsByPlace(
  game: Game,
  end: GameEndEvent,
): readonly (readonly string[])[] {
  const stillIn = playersStillIn(game).map(({ id }) => id);
  const lastOutFirst = playerIdsOut(game)
    .toReversed()
    .map((id) => [id]);

  if (end.result === "draw") return [stillIn, ...lastOutFirst];

  const others = stillIn.filter((id) => id !== end.winnerId);
  return [[end.winnerId], others, ...lastOutFirst];
}
