import type { Game } from "../game/game";
import { findGameEnd } from "../game/gameStatus";
import type { PastGame, UnreadableReason } from "../storage/gameStorage";
import { playerName } from "./eventWords";
import { formatDate } from "./formatDate";

/** What the list says about a game. */
export interface PastGameWords {
  readonly date: string;
  readonly result: string;
  /** Empty when the game cannot be read. */
  readonly players: string;
}

export function describePastGame(
  past: PastGame,
  format = formatDate,
): PastGameWords {
  return {
    date:
      past.startedAt === undefined ? "Unknown date" : format(past.startedAt),
    result:
      past.type === "game" ? describeResult(past.game) : "Cannot be opened",
    players:
      past.type === "game"
        ? past.game.players.map(({ name }) => name).join(", ")
        : "",
  };
}

function describeResult(game: Game): string {
  const end = findGameEnd(game);
  if (!end) return "Not finished";
  return end.result === "win"
    ? `${playerName(game, end.winnerId)} won`
    : "Draw";
}

export const unreadableMessages: Record<UnreadableReason, string> = {
  damaged: "The data of this game is damaged. It was not changed or deleted.",
  "newer-version":
    "A newer version of the app saved this game. It was not changed or deleted. Close the app and open it again to get the newest version.",
};
