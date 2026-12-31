import { isValidTime } from "../game/checks";
import type { Time } from "../game/game";
import { isNote, noteField } from "../game/note";
import { readGame } from "../game/readGame";
import type { PastGame, SavedGame, UnreadableReason } from "./gameStorage";

/** Raise it when the format changes, and teach readRecord to read the old one. */
export const RECORD_VERSION = 1;

/** One saved game, as it is written on the device. */
export interface GameRecord extends SavedGame {
  /** The same as the ID of the game. The database finds the record with it. */
  readonly id: string;
  readonly version: number;
  /** The tab that the game belongs to: see indexedDbStorage.ts. */
  readonly savedBy: string;
}

export type ReadResult =
  | { readonly ok: true; readonly saved: SavedGame }
  | { readonly ok: false; readonly reason: UnreadableReason };

export function createRecord(saved: SavedGame, savedBy: string): GameRecord {
  const { game, putAside, winnerPutAside, note } = saved;
  return {
    id: game.id,
    version: RECORD_VERSION,
    savedBy,
    game,
    putAside,
    winnerPutAside,
    ...noteField(note),
  };
}

/**
 * Checks a record before anything uses it. It can be anything: an older or newer
 * version of the app may have written it, or someone may have changed it by hand.
 */
export function readRecord(data: unknown): ReadResult {
  const { id, version, savedBy, game, putAside, winnerPutAside, note } =
    fieldsOf(data);

  // First of all: nothing is known about the other fields of a newer version.
  if (Number.isSafeInteger(version) && Number(version) > RECORD_VERSION) {
    return { ok: false, reason: "newer-version" };
  }

  const result = readGame(game);
  if (
    version !== RECORD_VERSION ||
    typeof savedBy !== "string" ||
    !result.ok ||
    result.game.id !== id ||
    !isListOfTexts(putAside) ||
    typeof winnerPutAside !== "boolean" ||
    // Games that were saved before notes existed do not have this field.
    (note !== undefined && !isNote(note))
  ) {
    return { ok: false, reason: "damaged" };
  }
  return {
    ok: true,
    saved: {
      game: result.game,
      putAside,
      winnerPutAside,
      ...noteField(note),
    },
  };
}

/** Turns a record into a line of the list. A damaged one becomes a line as well. */
export function readPastGame(data: unknown): PastGame {
  const result = readRecord(data);
  if (result.ok) {
    const { game, note } = result.saved;
    return {
      type: "game",
      id: game.id,
      startedAt: game.startedAt,
      game,
      ...noteField(note),
    };
  }
  return {
    type: "unreadable",
    id: String(fieldsOf(data).id),
    startedAt: readStartTime(data),
    reason: result.reason,
  };
}

/**
 * Newest first, by the time they started. Records without a time come last. This needs
 * only the time, so that the list can be sorted before the slow check of every game.
 */
export function sortNewestFirst(records: readonly unknown[]): unknown[] {
  return records
    .map((record) => ({ record, time: readStartTime(record) ?? 0 }))
    .sort((a, b) => b.time - a.time)
    .map(({ record }) => record);
}

/** The start of a game, also when the rest of its record cannot be read. */
function readStartTime(data: unknown): Time | undefined {
  const game = fieldsOf(data).game as Partial<Record<string, unknown>> | null;
  const time = game?.startedAt;
  return typeof time === "number" && isValidTime(time) ? time : undefined;
}

/** What a record is before it is checked: any field can be missing or wrong. */
export type UnknownRecord = Partial<Record<keyof GameRecord, unknown>>;

/** The fields of any data. */
export function fieldsOf(data: unknown): UnknownRecord {
  return typeof data === "object" && data !== null ? data : {};
}

function isListOfTexts(data: unknown): data is string[] {
  return Array.isArray(data) && data.every((item) => typeof item === "string");
}
