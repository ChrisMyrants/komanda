import type { Game, Time } from "../game/game";

/** Everything that is needed to go on with a game after the app was closed. */
export interface SavedGame {
  readonly game: Game;
  /** The reasons that were answered with "Keep playing". Only the screens read them. */
  readonly putAside: readonly string[];
  /** Whether the question about the winner was answered with "Keep playing". */
  readonly winnerPutAside: boolean;
  /** What people wrote about the game. Missing when they wrote nothing. */
  readonly note?: string;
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
  readonly note?: string;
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

/** One file with every saved game. */
export interface GameCopy {
  /** With a name to save it under. */
  readonly file: File;
  readonly gameCount: number;
  /** A change made in this tab could not be saved, or not yet, so it is not in the file. */
  readonly isMissingChanges: boolean;
}

/** Why a file is refused as a whole. */
export type FileProblem =
  | "not-from-app"
  | "damaged"
  | "empty"
  | "too-large"
  | "newer-version"
  /** The phone does not hand over what is in the file. */
  | "not-readable";

export type ImportResult =
  | {
      readonly type: "loaded";
      readonly added: number;
      /** They were on the device before, and were not changed. */
      readonly alreadyHere: number;
      readonly unreadable: number;
    }
  | { readonly type: "refused"; readonly problem: FileProblem }
  /** The device could not save the games. None was added. */
  | { readonly type: "failed" }
  /** The device gave no answer in time. All games were added, or none. */
  | { readonly type: "unknown" };

/**
 * What the app needs from a storage. The screens know only this, so they do not
 * depend on IndexedDB, and the tests can use a simple stand-in.
 *
 * At most one game is open, the one the app goes back to: the last one that was saved
 * while it was on the screen, until it is closed or deleted. A game belongs to the tab
 * that loaded it last, and only that tab can change it.
 *
 * Every function but one fails (its promise is rejected) when the device cannot save or load.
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
   * Every saved game that can be read, in any order, to find the names in them. It
   * changes nothing on the device, and never makes a save wait for more than a moment, in
   * any tab. The price: a game that changes meanwhile can be missing or in an older state.
   *
   * `stop` ends it at once, and then it fails. A save that is sent after that does not
   * wait for it at all.
   */
  loadGamesForNames(stop: AbortSignal): Promise<readonly Game[]>;
  /**
   * Deletes this game, whichever tab it belongs to. No tab that has it open can save it
   * again. When the device refuses, the game is still there. When it gives no answer in
   * time, this fails too, and tries to stop the deletion. But if the device had already
   * deleted the game and only its answer is late, the game is gone.
   */
  deletePastGame(gameId: string): Promise<void>;
  /**
   * Every saved game in one file, also the ones that cannot be opened. It changes nothing
   * on the device.
   */
  exportGames(): Promise<GameCopy>;
  /**
   * Adds the games in a file that are not on the device yet, all together or none. A game
   * that is on the device never changes, and the open game stays the open one. Unlike the
   * other functions, this one never fails: the result says what went wrong.
   */
  importGames(file: Blob): Promise<ImportResult>;
}
