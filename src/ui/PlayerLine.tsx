import type { ReactNode } from "react";
import type { Game } from "../game/game";
import { describeOut } from "./eventWords";

interface PlayerLineProps {
  game: Game;
  playerId: string;
  /** The number at the start: the place or the life of the player. */
  children: ReactNode;
}

/** A player with their commanders, and whether they were out or conceded. */
export function PlayerLine({ game, playerId, children }: PlayerLineProps) {
  const index = game.players.findIndex(({ id }) => id === playerId);
  const { name, commanders } = game.players[index];
  return (
    <li className={`line color-${index + 1}`}>
      {children}
      <div className="standing-player">
        <h2>{name}</h2>
        {commanders.map((commander) => (
          <p key={commander.id}>{commander.name}</p>
        ))}
      </div>
      <p className="standing-out">{describeOut(game, playerId)}</p>
    </li>
  );
}
