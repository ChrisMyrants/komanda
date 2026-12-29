import { addEvent } from "./addEvent";
import { createGame } from "./createGame";
import type { GameResult } from "./gameResult";
import { hasGameShape } from "./hasGameShape";

/**
 * Turns data from outside, such as a saved game, into a game, or says why it is
 * refused. The data can be anything: this never throws.
 *
 * It plays the game again from the start, one event at a time. So a game that was
 * read has passed the same rules as a game that was played, without a second list
 * of rules that could become different.
 */
export function readGame(data: unknown): GameResult {
  if (!hasGameShape(data)) return { ok: false, reason: "wrong-format" };

  return data.events.reduce<GameResult>(
    (result, event) => (result.ok ? addEvent(result.game, event) : result),
    createGame(data),
  );
}
