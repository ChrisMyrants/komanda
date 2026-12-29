import type { Game } from "./game";

/** Why data was refused. The screens decide which words to show for each one. */
export type RefusalReason =
  | "wrong-format"
  | "empty-id"
  | "duplicate-id"
  | "invalid-time"
  | "invalid-starting-life"
  | "wrong-player-count"
  | "wrong-commander-count"
  | "empty-player-name"
  | "duplicate-player-name"
  | "empty-commander-name"
  | "unknown-player"
  | "unknown-commander"
  | "invalid-amount"
  | "poison-below-zero"
  | "player-out"
  | "last-player"
  | "game-ended"
  | "nothing-to-undo";

/**
 * What every function that creates or changes a game returns. TypeScript lets
 * the caller use `game` only after checking `ok`, so a refusal cannot be
 * overlooked the way a thrown error can.
 */
export type GameResult =
  | { readonly ok: true; readonly game: Game }
  | { readonly ok: false; readonly reason: RefusalReason };
