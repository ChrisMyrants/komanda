import type { Game } from "../game/game";
import { playerName } from "./eventWords";
import { Question } from "./Question";
import { useIgnoreTapsAround } from "./useIgnoreTapsAround";

interface WinnerQuestionProps {
  game: Game;
  playerId: string;
  onWin: () => void;
  onKeepPlaying: () => void;
}

/** Asks whether the last player in the game won. */
export function WinnerQuestion({
  game,
  playerId,
  onWin,
  onKeepPlaying,
}: WinnerQuestionProps) {
  useIgnoreTapsAround();

  return (
    <Question
      question={`Did ${playerName(game, playerId)} win?`}
      explanation="Everyone else is out."
      yes="Yes"
      no="Keep playing"
      onYes={onWin}
      onNo={onKeepPlaying}
    />
  );
}
