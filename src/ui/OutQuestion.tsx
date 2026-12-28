import { useLayoutEffect } from "react";
import type { EliminationSuggestion } from "../game/calculateEliminationSuggestions";
import type { Game } from "../game/game";
import { describeReasons, playerName } from "./eventWords";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { Question } from "./Question";

interface OutQuestionProps {
  game: Game;
  suggestion: EliminationSuggestion;
  onOut: () => void;
  onKeepPlaying: () => void;
}

/** Asks whether a player who reached a limit is out. */
export function OutQuestion({
  game,
  suggestion,
  onOut,
  onKeepPlaying,
}: OutQuestionProps) {
  // No tap opens this question: it appears by itself, while other people may be
  // tapping. So the taps are ignored here, when it comes and when it goes.
  useLayoutEffect(() => {
    ignoreTapsForAMoment();
    return ignoreTapsForAMoment;
  }, []);

  return (
    <Question
      question={`Is ${playerName(game, suggestion.playerId)} out?`}
      explanation={
        <ul>
          {describeReasons(game, suggestion).map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      }
      yes="Yes, out"
      no="Keep playing"
      onYes={onOut}
      onNo={onKeepPlaying}
    />
  );
}
