import { fieldsOf, readRecord } from "./gameRecord";
import type { FileProblem, SavedGame } from "./gameStorage";
import { inParts } from "./inParts";

/**
 * The file with a copy of all games: decision 22 in docs/architecture.md. It is JSON:
 *
 *   {"app":"komanda","version":1,"games":[...]}
 *
 * Each game is the record as it is stored on the device, with a version of its own.
 */

const APP_NAME = "komanda";

/** Raise it when the part around the games changes. The games have their own number. */
const FILE_VERSION = 1;

/** Many times more than years of games. Reading more could crash a phone. */
export const LARGEST_FILE_BYTES = 50_000_000;

/**
 * Far more than people can tap in one evening. Checking a game takes longer and longer
 * with every event, so a made-up file could keep the page busy for hours.
 */
export const MOST_EVENTS = 5000;

/** How a file starts that this app has written, also when its end is missing. */
const START_OF_FILE = /^\s*\{\s*"app"\s*:\s*"komanda"/;

/** Also takes records that cannot be opened. They go into the file as they are. */
export async function createGameFile(
  records: readonly unknown[],
  now: Date,
): Promise<File> {
  const games: string[] = [];
  for await (const part of inParts(records)) {
    games.push(...part.map((record) => JSON.stringify(record)));
  }
  const start = `{"app":"${APP_NAME}","version":${FILE_VERSION},"games":[\n`;
  return new File([start, games.join(",\n"), "\n]}\n"], fileName(now), {
    type: "application/json",
  });
}

/** Uses the date of the phone. toISOString would give the date in London. */
function fileName(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `komanda-${now.getFullYear()}-${month}-${day}.json`;
}

export type FileContent =
  | {
      readonly ok: true;
      /** The games that passed every check, each ID once. */
      readonly games: readonly SavedGame[];
      readonly unreadable: number;
    }
  | { readonly ok: false; readonly problem: FileProblem };

/** Reads and checks a file that can be anything. This never throws. */
export async function readGameFile(file: Blob): Promise<FileContent> {
  if (file.size > LARGEST_FILE_BYTES) return refuse("too-large");
  let text: string;
  try {
    text = await file.text();
  } catch {
    // For example a file in a cloud that the phone cannot reach now.
    return refuse("not-readable");
  }
  if (text.trim() === "") return refuse("empty");

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return refuse(START_OF_FILE.test(text) ? "damaged" : "not-from-app");
  }
  const { app, version, games } = (
    typeof data === "object" && data !== null ? data : {}
  ) as Partial<Record<string, unknown>>;

  if (app !== APP_NAME) return refuse("not-from-app");
  // Before the games: nothing is known about the other fields of a newer version.
  if (Number.isSafeInteger(version) && Number(version) > FILE_VERSION) {
    return refuse("newer-version");
  }
  if (version !== FILE_VERSION || !Array.isArray(games)) {
    return refuse("damaged");
  }
  return checkGames(games);
}

function refuse(problem: FileProblem): FileContent {
  return { ok: false, problem };
}

async function checkGames(records: readonly unknown[]): Promise<FileContent> {
  const games = new Map<string, SavedGame>();
  let unreadable = 0;
  for await (const part of inParts(records)) {
    for (const record of part) {
      const saved = readSavedGame(record);
      if (!saved) unreadable++;
      // The first one stays, if a game is in the file twice.
      else if (!games.has(saved.game.id)) games.set(saved.game.id, saved);
    }
  }
  return { ok: true, games: [...games.values()], unreadable };
}

/** The same check as for a game on the device, and two against made-up files. */
function readSavedGame(record: unknown): SavedGame | undefined {
  // Before the check itself, because that would take too long.
  const { events } = Object(fieldsOf(record).game) as { events?: unknown };
  if (Array.isArray(events) && events.length > MOST_EVENTS) return undefined;

  const result = readRecord(record);
  return result.ok && result.saved.game.events.every(isFlat)
    ? result.saved
    : undefined;
}

/**
 * Events hold only texts and numbers. Lists inside lists, thousands of them, would be
 * saved with the event, and then the app could never write that game as text again.
 */
function isFlat(event: object): boolean {
  return Object.values(event).every((value) => typeof value !== "object");
}
