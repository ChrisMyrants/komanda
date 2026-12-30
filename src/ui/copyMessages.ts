import type {
  FileProblem,
  GameCopy,
  ImportResult,
} from "../storage/gameStorage";

export interface CopyMessage {
  readonly words: string;
  /** Shown like the other problems, and read aloud at once by a screen reader. */
  readonly isProblem: boolean;
}

export const busyMessages = {
  saving: "Saving a copy…",
  loading: "Loading the copy…",
};

export const exportFailedMessage: CopyMessage = {
  words:
    "The copy could not be made. Your games are still here and did not change. Try again.",
  isProblem: true,
};

/** What to say after "Save a copy". */
export function describeCopy(copy: GameCopy): CopyMessage {
  const { file, gameCount, isMissingChanges } = copy;
  if (gameCount === 0) return good("There are no games to save.");
  // The browser does not tell the app whether people really kept the file.
  const words = `The copy with ${games(gameCount)} is ready. Look for ${file.name} in your downloads.`;
  return isMissingChanges
    ? bad(
        `${words} The last change of a game is not saved yet, so it is not in the copy. Save another copy later.`,
      )
    : good(words);
}

/** What to say after "Load a copy". */
export function describeImport(result: ImportResult): CopyMessage {
  switch (result.type) {
    case "loaded":
      return good(describeCounts(result));
    case "refused":
      return bad(fileProblems[result.problem]);
    case "failed":
      return bad(
        "The device could not save the games, so nothing was added. It may be full. Free some space and load the file again.",
      );
    case "unknown":
      return bad(
        "The device did not answer in time, so it is not known whether the games were added. You can safely load the file again: no game is added twice.",
      );
  }
}

const fileProblems: Record<FileProblem, string> = {
  "not-from-app":
    "This file is not from komanda. Nothing was added. Choose a file that was made with “Save a copy”.",
  damaged:
    "This file is damaged. Nothing was added. Choose another copy, or save a new one where the games still are.",
  empty:
    "This file is empty. Nothing was added. Choose another copy, or save a new one where the games still are.",
  "too-large":
    "This file is larger than 50 MB, which is too large to load. Nothing was added. Choose a file that was made with “Save a copy”.",
  "newer-version":
    "A newer version of the app made this file. Nothing was added. Close the app and open it again to get the newest version, then load the file again.",
  "not-readable":
    "The phone could not open this file. Nothing was added. Check that the file is on this phone, and choose it again.",
};

/** Leaves out what is zero, but always says how many games were added. */
function describeCounts({
  added,
  alreadyHere,
  unreadable,
}: Extract<ImportResult, { type: "loaded" }>): string {
  if (added + alreadyHere + unreadable === 0) {
    return "There are no games in this file.";
  }
  const sentences = [
    added === 0
      ? "No games were added."
      : `${games(added)} ${wasOrWere(added)} added.`,
  ];
  if (alreadyHere > 0) {
    sentences.push(
      `${games(alreadyHere)} ${wasOrWere(alreadyHere)} already here and did not change.`,
    );
  }
  if (unreadable > 0) {
    sentences.push(
      `${games(unreadable)} could not be read and ${wasOrWere(unreadable)} not added.`,
    );
  }
  return sentences.join(" ");
}

function games(count: number): string {
  return count === 1 ? "1 game" : `${count} games`;
}

function wasOrWere(count: number): string {
  return count === 1 ? "was" : "were";
}

function good(words: string): CopyMessage {
  return { words, isProblem: false };
}

function bad(words: string): CopyMessage {
  return { words, isProblem: true };
}
