import { useId, useLayoutEffect, useRef } from "react";
import type { Game } from "../game/game";
import { playersStillIn } from "../game/gameStatus";
import { ModalDialog } from "./ModalDialog";
import { TapButton } from "./TapButton";

interface EndGamePanelProps {
  game: Game;
  onWin: (playerId: string) => void;
  onDraw: () => void;
  onLeave: () => void;
  onClose: () => void;
}

/** The ways to end a game at any moment, with a result or without one. */
export function EndGamePanel({
  game,
  onWin,
  onDraw,
  onLeave,
  onClose,
}: EndGamePanelProps) {
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);

  // The browser gives the focus to the first button, and that one ends the game:
  // pressing Enter twice would be enough. This runs after the panel has opened,
  // because React runs the effects of the components inside first.
  useLayoutEffect(() => title.current?.focus(), []);

  return (
    <ModalDialog titleId={titleId} className="panel" onClose={onClose}>
      <h2 ref={title} id={titleId} tabIndex={-1} className="panel-top">
        End game
      </h2>

      <p>Who won? The game ends at once.</p>
      <ul className="results">
        {playersStillIn(game).map((player) => (
          <li key={player.id}>
            <TapButton
              className={`color-${game.players.indexOf(player) + 1}`}
              onTap={() => onWin(player.id)}
            >
              {player.name} won
            </TapButton>
          </li>
        ))}
        <li>
          <TapButton className="color-none" onTap={onDraw}>
            Draw
          </TapButton>
        </li>
      </ul>

      <div className="line equal ways-out">
        <TapButton onTap={onLeave}>Leave without a result</TapButton>
      </div>

      <div className="line panel-bottom">
        <TapButton className="main-action" onTap={onClose}>
          Back to the game
        </TapButton>
      </div>
    </ModalDialog>
  );
}
