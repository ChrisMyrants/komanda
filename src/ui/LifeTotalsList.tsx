import { calculateLife } from "../game/calculateLife";
import type { Game } from "../game/game";
import { PlayerLine } from "./PlayerLine";

/** Every player of a game that has not ended, with their life so far. */
export function LifeTotalsList({ game }: { game: Game }) {
  const life = calculateLife(game);
  return (
    <>
      <p>Life totals so far:</p>
      <ul className="standings">
        {game.players.map(({ id }) => (
          <PlayerLine key={id} game={game} playerId={id}>
            <p className="place">
              <span className="only-for-screen-readers">Life </span>
              {life.get(id)}
            </p>
          </PlayerLine>
        ))}
      </ul>
    </>
  );
}
