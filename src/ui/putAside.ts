import {
  calculateEliminationSuggestions,
  calculateLimitsReached,
  type EliminationSuggestion,
} from "../game/calculateEliminationSuggestions";
import type { Game } from "../game/game";

/**
 * Decides when to ask "Is Anna out?". The limits are in src/game/. Here is only
 * what was already answered with "Keep playing".
 */

/** One reason of one player, written as a text so that it can be compared. */
export type ReasonKey = string;

/** Each commander is a reason of its own. */
function reasonKeys({
  playerId,
  reasons,
}: EliminationSuggestion): readonly ReasonKey[] {
  return reasons.flatMap((reason) =>
    reason.type === "commander-damage"
      ? reason.commanderIds.map((id) => JSON.stringify([playerId, id]))
      : [JSON.stringify([playerId, reason.type])],
  );
}

/**
 * The player to ask about, with every reason: one with a reason that was not put
 * aside. The player who is already asked about comes first, and then the order
 * of the list. Otherwise the question could change to another player just before
 * someone answers it.
 */
export function findOutQuestion(
  game: Game,
  putAside: readonly ReasonKey[],
  askedPlayerId?: string,
): EliminationSuggestion | undefined {
  const toAsk = calculateEliminationSuggestions(game).filter((suggestion) =>
    reasonKeys(suggestion).some((key) => !putAside.includes(key)),
  );
  return toAsk.find(({ playerId }) => playerId === askedPlayerId) ?? toAsk[0];
}

/** "Keep playing": remembers every reason that was in the question. */
export function putReasonsAside(
  putAside: readonly ReasonKey[],
  suggestion: EliminationSuggestion,
): readonly ReasonKey[] {
  return [...new Set([...putAside, ...reasonKeys(suggestion)])];
}

/**
 * Forgets the reasons that went away, so that the app asks again when they come
 * back. Call it after every change of the game.
 */
export function forgetGoneReasons(
  putAside: readonly ReasonKey[],
  game: Game,
): readonly ReasonKey[] {
  if (putAside.length === 0) return putAside;
  // Not the suggestions: a player who goes out is no longer suggested, but the
  // reason is still there if that is undone.
  const reached = calculateLimitsReached(game).flatMap(reasonKeys);
  return putAside.filter((key) => reached.includes(key));
}
