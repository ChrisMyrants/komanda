import type { Game } from "../game/game";

/** Everything that is needed to go on with a game after the app was closed. */
export interface SavedGame {
  readonly game: Game;
  /** The reasons that were answered with "Keep playing". Only the screens read them. */
  readonly putAside: readonly string[];
  /** Whether the question about the winner was answered with "Keep playing". */
  readonly winnerPutAside: boolean;
}

/** A game as it is on the device now. */
export interface StoredGame {
  readonly saved: SavedGame;
  /**
   * How many times it has been saved, or 0 for a game that never was. Whoever
   * changes a game says which revision they know. If the device has another one,
   * someone else changed the game, for example in a second tab.
   */
  readonly revision: number;
}

/** Why a saved game cannot be opened. */
export type UnreadableReason = "damaged" | "newer-version";

export type OpenedGame =
  | ({ readonly type: "game" } & StoredGame)
  | { readonly type: "no-game" }
  | { readonly type: "unreadable"; readonly reason: UnreadableReason };

export type ChangeResult = "done" | "changed-elsewhere";

/**
 * What the app needs from a storage. The screens know only this, so they do not
 * depend on IndexedDB, and the tests can use a simple stand-in.
 *
 * At most one game is open: the one the app goes back to. Every function fails (its
 * promise is rejected) when the device cannot save or load.
 */
export interface GameStorage {
  /** The open game, if there is one. It changes nothing. */
  loadOpenGame(): Promise<OpenedGame>;
  /**
   * Saves the whole game, and makes it the open one. "done" means that its revision
   * is now one higher, and "changed-elsewhere" that nothing was saved.
   */
  saveGame(saved: SavedGame, revision: number): Promise<ChangeResult>;
  /** No game is open any more. The game itself stays saved. */
  closeGame(gameId: string, revision: number): Promise<ChangeResult>;
  /** Deletes this game, unless it was changed elsewhere. */
  deleteGame(gameId: string, revision: number): Promise<ChangeResult>;
}
