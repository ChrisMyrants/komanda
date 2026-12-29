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
   * The number of its last change, or 0 for a game that was never saved. It shows
   * whether someone else has changed the game, for example in a second tab.
   */
  readonly revision: number;
}

/** Why a saved game cannot be opened. */
export type UnreadableReason = "damaged" | "newer-version";

export type OpenedGame =
  | ({ readonly type: "game" } & StoredGame)
  | { readonly type: "no-game" }
  | { readonly type: "unreadable"; readonly reason: UnreadableReason };

/** "changed-elsewhere" means that nothing was saved. */
export type ChangeResult = "done" | "changed-elsewhere";

/**
 * What the app needs from a storage. The screens know only this, so they do not
 * depend on IndexedDB, and the tests can use a simple stand-in.
 *
 * At most one game is open, the one the app goes back to: the last one that was saved,
 * until it is closed or deleted. Every function fails (its promise is rejected) when
 * the device cannot save or load.
 */
export interface GameStorage {
  /** The open game, if there is one. Loading it twice gives the same. */
  loadOpenGame(): Promise<OpenedGame>;
  /**
   * The first change of a game since it was opened or started. It is saved only if the
   * game on the device still has the revision before this one. From then on the game
   * belongs to this tab: another tab that had it is told so at its next change.
   */
  takeGame(saved: SavedGame, revision: number): Promise<ChangeResult>;
  /**
   * Every later change, as long as no other tab has taken the game. It is sent
   * to the device before the browser does anything else, so it is saved even if the
   * page is closed right after.
   */
  saveGame(saved: SavedGame, revision: number): Promise<ChangeResult>;
  /** No game is open any more. The game itself stays saved. */
  closeGame(gameId: string, revision: number): Promise<ChangeResult>;
  /** Deletes this game, unless it was changed elsewhere. */
  deleteGame(gameId: string, revision: number): Promise<ChangeResult>;
}
