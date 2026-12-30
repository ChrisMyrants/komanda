import { calculateStandings } from "../game/calculateStandings";
import type { Game } from "../game/game";
import { PlayerLine } from "./PlayerLine";

/** Every player of a game that has ended, from first to last. */
export function StandingsList({ game }: { game: Game }) {
  return (
    // An ordered list, but with our own numbers: players can share a place.
    <ol className="standings">
      {calculateStandings(game)?.map(({ playerId, place }) => (
        <PlayerLine key={playerId} game={game} playerId={playerId}>
          <p className={`place ${place === 1 ? "first" : ""}`}>
            <span className="only-for-screen-readers">Place </span>
            {place}
          </p>
        </PlayerLine>
      ))}
    </ol>
  );
}
