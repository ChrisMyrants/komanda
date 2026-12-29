import { readGame } from "../game/readGame";
import type { SavedGame, StoredGame, UnreadableReason } from "./gameStorage";

/** Raise it when the format changes, and teach readRecord to read the old one. */
export const RECORD_VERSION = 1;

/** One saved game, as it is written on the device. */
export interface GameRecord extends SavedGame {
  /** The same as the ID of the game. The database finds the record with it. */
  readonly id: string;
  readonly version: number;
  readonly revision: number;
  /** The tab that the game belongs to: see indexedDbStorage.ts. */
  readonly savedBy: string;
}

export type ReadResult =
  | ({ readonly ok: true } & StoredGame)
  | { readonly ok: false; readonly reason: UnreadableReason };

export function createRecord(
  saved: SavedGame,
  revision: number,
  savedBy: string,
): GameRecord {
  const { game, putAside, winnerPutAside } = saved;
  return {
    id: game.id,
    version: RECORD_VERSION,
    revision,
    savedBy,
    game,
    putAside,
    winnerPutAside,
  };
}

/**
 * Checks a record before anything uses it. It can be anything: an older or newer
 * version of the app may have written it, or someone may have changed it by hand.
 */
export function readRecord(data: unknown): ReadResult {
  const { id, version, revision, savedBy, game, putAside, winnerPutAside } =
    fieldsOf(data);

  // First of all: nothing is known about the other fields of a newer version.
  if (isWholeNumber(version) && version > RECORD_VERSION) {
    return { ok: false, reason: "newer-version" };
  }

  const result = readGame(game);
  if (
    version !== RECORD_VERSION ||
    !isWholeNumber(revision) ||
    typeof savedBy !== "string" ||
    !result.ok ||
    result.game.id !== id ||
    !isListOfTexts(putAside) ||
    typeof winnerPutAside !== "boolean"
  ) {
    return { ok: false, reason: "damaged" };
  }
  return {
    ok: true,
    saved: { game: result.game, putAside, winnerPutAside },
    revision,
  };
}

/** What a record is before it is checked: any field can be missing or wrong. */
export type UnknownRecord = Partial<Record<keyof GameRecord, unknown>>;

/** The fields of any data. */
export function fieldsOf(data: unknown): UnknownRecord {
  return typeof data === "object" && data !== null ? data : {};
}

function isWholeNumber(data: unknown): data is number {
  return Number.isSafeInteger(data);
}

function isListOfTexts(data: unknown): data is string[] {
  return Array.isArray(data) && data.every((item) => typeof item === "string");
}
