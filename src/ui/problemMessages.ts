import type { SetupReason } from "../game/findSetupProblems";

/**
 * The words for each problem. TypeScript reports an error here if the game
 * logic gets a new one and its words are missing.
 */
export const problemMessages: Record<SetupReason, string> = {
  "empty-player-name": "Enter a name for this player.",
  "duplicate-player-name": "Another player has the same name.",
  "empty-commander-name": "Enter the name of the commander.",
  "unknown-player":
    'Choose who goes first, on the card of a player or with "Random first".',
  "invalid-starting-life": "Enter a whole number, 1 or more.",
};
