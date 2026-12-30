import type { PastGame } from "../storage/gameStorage";
import { describePastGame } from "./pastGameWords";
import { TapButton } from "./TapButton";

interface PastGameButtonProps {
  past: PastGame;
  onOpen: () => void;
}

/** One line of the list. A tap opens the details. */
export function PastGameButton({ past, onOpen }: PastGameButtonProps) {
  const { date, result, players } = describePastGame(past);
  return (
    // The value lets the list find the button again: see PastGamesScreen.
    <TapButton value={past.id} onTap={onOpen}>
      <span className="game-date">{date}</span>
      <strong>{result}</strong>
      {players && <span>{players}</span>}
    </TapButton>
  );
}
