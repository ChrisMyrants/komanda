import { calculateStandings } from "../game/calculateStandings";
import type { Game } from "../game/game";
import { describeOut } from "./eventWords";

/** Every player of a game that has ended, from first to last. */
export function StandingsList({ game }: { game: Game }) {
  return (
    // An ordered list, but with our own numbers: players can share a place.
    <ol className="standings">
      {calculateStandings(game)?.map(({ playerId, place }) => {
        const index = game.players.findIndex(({ id }) => id === playerId);
        const { name, commanders } = game.players[index];
        return (
          <li key={playerId} className={`line color-${index + 1}`}>
            <p className={`place ${place === 1 ? "first" : ""}`}>
              <span className="only-for-screen-readers">Place </span>
              {place}
            </p>
            <div className="standing-player">
              <h2>{name}</h2>
              {commanders.map((commander) => (
                <p key={commander.id}>{commander.name}</p>
              ))}
            </div>
            <p className="standing-out">{describeOut(game, playerId)}</p>
          </li>
        );
      })}
    </ol>
  );
}
