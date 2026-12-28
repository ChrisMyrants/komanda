import {
  calculateCommanderDamage,
  type DamageByCommander,
} from "./calculateCommanderDamage";
import { calculateLife } from "./calculateLife";
import { calculatePoison } from "./calculatePoison";
import type { Game } from "./game";

/** All the totals of every player at one moment, each by player ID. */
export interface Totals {
  readonly life: ReadonlyMap<string, number>;
  readonly poison: ReadonlyMap<string, number>;
  readonly commanderDamage: ReadonlyMap<string, DamageByCommander>;
}

/** Puts all the totals together. The rules stay in the functions it calls. */
export function calculateTotals(game: Game): Totals {
  return {
    life: calculateLife(game),
    poison: calculatePoison(game),
    commanderDamage: calculateCommanderDamage(game),
  };
}
