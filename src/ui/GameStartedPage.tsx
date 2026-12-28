import { useEffect, useRef } from "react";
import { calculateLife } from "../game/calculateLife";
import type { Game } from "../game/game";

interface GameStartedPageProps {
  game: Game;
  onBack: () => void;
}

/** A simple page until the real game screen exists (task 2.3). */
export function GameStartedPage({ game, onBack }: GameStartedPageProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const life = calculateLife(game);

  // The button that opened this page is gone. Without this, a screen reader
  // would not notice the new page.
  useEffect(() => heading.current?.focus(), []);

  return (
    <main>
      <h1 ref={heading} tabIndex={-1}>
        Game started
      </h1>
      <ul>
        {game.players.map((player, index) => (
          <li key={player.id} className={`player color-${index + 1}`}>
            <h2>{player.name}</h2>
            <p>{life.get(player.id)} life</p>
            {player.id === game.firstPlayerId && <p>Goes first</p>}
          </li>
        ))}
      </ul>
      <button type="button" className="main-action" onClick={onBack}>
        Back to setup
      </button>
    </main>
  );
}
