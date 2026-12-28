import type { EliminationSuggestion } from "../game/calculateEliminationSuggestions";
import type { Game } from "../game/game";
import { describeReasons, playerName } from "./eventWords";
import { Question } from "./Question";
import { useIgnoreTapsAround } from "./useIgnoreTapsAround";

interface OutQuestionProps {
  game: Game;
  suggestion: EliminationSuggestion;
  /** Whether everyone left may lose at once, so that it can also be a draw. */
  canBeDraw: boolean;
  onOut: () => void;
  onDraw: () => void;
  onKeepPlaying: () => void;
}

/** Asks whether a player who reached a limit is out. */
export function OutQuestion({
  game,
  suggestion,
  canBeDraw,
  onOut,
  onDraw,
  onKeepPlaying,
}: OutQuestionProps) {
  useIgnoreTapsAround();

  return (
    <Question
      question={`Is ${playerName(game, suggestion.playerId)} out?`}
      explanation={
        <>
          <ul>
            {describeReasons(game, suggestion).map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {canBeDraw && (
            <p>
              Everyone still in the game has reached a limit. If you all lose at
              the same time, it is a draw.
            </p>
          )}
        </>
      }
      yes="Yes, out"
      no="Keep playing"
      onYes={onOut}
      onNo={onKeepPlaying}
      other={canBeDraw ? { answer: "Draw", onTap: onDraw } : undefined}
    />
  );
}
