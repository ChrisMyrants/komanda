import type { SaveProblem } from "../storage/gameSaver";
import type { UnreadableReason } from "../storage/gameStorage";

/** While a game is on the screen. */
export const saveMessages: Record<SaveProblem, string> = {
  failed:
    "Saving did not work. Keep this page open, or the last changes are lost.",
  "opened-elsewhere":
    "This game was opened in another tab. Changes made here are not saved.",
};

/** Why the setup screen appears although there may be a saved game. */
export type SetupNotice =
  | "load-failed"
  | "not-saved"
  | "not-deleted"
  | "delete-failed"
  | UnreadableReason;

export const setupMessages: Record<SetupNotice, string> = {
  "load-failed":
    "Saved games cannot be opened right now. Nothing was deleted. You can still play a new game.",
  // Of the game that people have just left.
  "not-saved": saveMessages.failed,
  damaged:
    "The last game could not be opened, because its data is damaged. It was not changed or deleted. You can start a new game.",
  "newer-version":
    "The last game could not be opened, because a newer version of the app saved it. It was not changed or deleted. Reload to get the newest version.",
  "not-deleted":
    "The game was not deleted, because it was opened in another tab. Reload to open it.",
  "delete-failed":
    "The game could not be deleted. It opens again when you reload.",
};

/** Damaged data stays damaged, and a reload loses what is not saved yet. */
export const problemsWithoutReload: readonly SetupNotice[] = [
  "damaged",
  "not-saved",
];

/** For every problem that another try, or the latest data, can solve. */
export const reloadButton = {
  words: "Reload",
  onTap: () => window.location.reload(),
};
