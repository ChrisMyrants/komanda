import {
  calculateCommanderDamage,
  type DamageByCommander,
} from "./calculateCommanderDamage";
import { calculateLife } from "./calculateLife";
import { calculatePoison } from "./calculatePoison";
import type { Game } from "./game";
import { findGameEnd, playersStillIn } from "./gameStatus";

const LOSING_LIFE = 0;
const LOSING_COMMANDER_DAMAGE = 21;
const LOSING_POISON = 10;

/** One rule by which a player loses. */
export type EliminationReason =
  | { readonly type: "life" }
  | {
      readonly type: "commander-damage";
      /** Every commander that alone dealt enough damage. */
      readonly commanderIds: readonly string[];
    }
  | { readonly type: "poison" };

export interface EliminationSuggestion {
  readonly playerId: string;
  /** Every reason that applies, so there is always at least one. */
  readonly reasons: readonly EliminationReason[];
}

/**
 * Lists the players who should be out by the rules. It only suggests: some
 * cards change these rules, so a person adds the elimination.
 */
export function calculateEliminationSuggestions(
  game: Game,
): readonly EliminationSuggestion[] {
  if (findGameEnd(game)) return [];

  // The last player cannot be eliminated, so suggesting it would only lead to a
  // refusal. That player is the suggested winner instead.
  const players = playersStillIn(game);
  if (players.length === 1) return [];

  const life = calculateLife(game);
  const damage = calculateCommanderDamage(game);
  const poison = calculatePoison(game);

  return players
    .map(({ id }) => ({
      playerId: id,
      reasons: [
        ...lifeReasons(life.get(id)),
        ...damageReasons(damage.get(id)),
        ...poisonReasons(poison.get(id)),
      ],
    }))
    .filter(({ reasons }) => reasons.length > 0);
}

// Each function below returns a list with one reason, or an empty list. The
// lists are then easy to join. A Map can always return undefined, so they
// accept it, although every player has totals.

function lifeReasons(life: number | undefined): EliminationReason[] {
  return life !== undefined && life <= LOSING_LIFE ? [{ type: "life" }] : [];
}

function damageReasons(
  damage: DamageByCommander | undefined,
): EliminationReason[] {
  const commanderIds = [...(damage ?? [])]
    .filter(([, amount]) => amount >= LOSING_COMMANDER_DAMAGE)
    .map(([commanderId]) => commanderId);
  return commanderIds.length > 0
    ? [{ type: "commander-damage", commanderIds }]
    : [];
}

function poisonReasons(poison: number | undefined): EliminationReason[] {
  return poison !== undefined && poison >= LOSING_POISON
    ? [{ type: "poison" }]
    : [];
}
