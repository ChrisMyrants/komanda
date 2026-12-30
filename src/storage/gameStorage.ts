import type { Game, Time } from "../game/game";

/** Everything that is needed to go on with a game after the app was closed. */
export interface SavedGame {
  readonly game: Game;
  /** The reasons that were answered with "Keep playing". Only the screens read them. */
  readonly putAside: readonly string[];
  /** Whether the question about the winner was answered with "Keep playing". */
  readonly winnerPutAside: boolean;
}

/** A game that goes on the screen. */
export interface StoredGame {
  readonly saved: SavedGame;
  /**
   * "new": it is not on the device yet. "taken": it was loaded, and belongs to this
   * tab. "not-taken": it was loaded, but the device could not write that it belongs to
   * this tab, for example because it is full. Every save tries that again.
   */
  readonly status: "new" | "taken" | "not-taken";
}

/** Why a saved game cannot be opened. */
export type UnreadableReason = "damaged" | "newer-version";

export type OpenedGame =
  | ({ readonly type: "game" } & StoredGame)
  | { readonly type: "no-game" }
  | {
      readonly type: "unreadable";
      readonly gameId: string;
      readonly reason: UnreadableReason;
    };

/** A game in the list of past games. It is only looked at, so it belongs to no tab. */
export type PastGame = ReadablePastGame | UnreadablePastGame;

export interface ReadablePastGame {
  readonly type: "game";
  readonly id: string;
  readonly startedAt: Time;
  readonly game: Game;
}

export interface UnreadablePastGame {
  readonly type: "unreadable";
  readonly id: string;
  /** Undefined when not even that can be read. */
  readonly startedAt: Time | undefined;
  readonly reason: UnreadableReason;
}

/**
 * "opened-elsewhere" means that the game belongs to a newer tab, and "deleted-elsewhere"
 * that another tab has deleted it. In both cases nothing was changed.
 */
export type ChangeResult = "done" | "opened-elsewhere" | "deleted-elsewhere";

/**
 * What the app needs from a storage. The screens know only this, so they do not
 * depend on IndexedDB, and the tests can use a simple stand-in.
 *
 * At most one game is open, the one the app goes back to: the last one that was saved
 * while it was on the screen, until it is closed or deleted. A game belongs to the tab
 * that loaded it last, and only that tab can change it.
 *
 * Every function fails (its promise is rejected) when the device cannot save or load.
 */
export interface GameStorage {
  /**
   * The open game, if there is one. From now on it belongs to this tab: another tab
   * that had it is told so at its next change. Loading it twice does no harm.
   */
  loadOpenGame(): Promise<OpenedGame>;
  /** Does the same with a game from the list, and makes it the open one. */
  openGame(gameId: string): Promise<OpenedGame>;
  /**
   * Saves the game. It is sent to the device before the browser does anything else, so
   * it is saved even if the page is closed right after. Only a game that is
   * "not-taken" first needs an answer from the device.
   *
   * `isOnScreen` makes it the open game. It is false for a late save of a game that
   * people have left.
   */
  saveGame(saved: SavedGame, isOnScreen: boolean): Promise<ChangeResult>;
  /** The app does not go back to this game any more. The game itself stays saved. */
  closeGame(gameId: string): Promise<ChangeResult>;
  /** Deletes only this game, if it belongs to this tab. */
  deleteGame(gameId: string): Promise<ChangeResult>;
  /**
   * Every saved game, newest first, in parts: checking hundreds of games takes a while,
   * and the first ones can already be shown. It changes nothing on the device.
   */
  loadPastGames(): AsyncIterable<readonly PastGame[]>;
  /**
   * Deletes this game, whichever tab it belongs to. No tab that has it open can save it
   * again. When this fails, the game is still there, and is not deleted later either.
   */
  deletePastGame(gameId: string): Promise<void>;
}
