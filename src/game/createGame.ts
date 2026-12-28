import { hasDuplicates, isEmptyId, isValidTime, isWholeNumber } from "./checks";
import type { Game, Player, Time } from "./game";
import type { GameResult, RefusalReason } from "./gameResult";
import { normalizeName } from "./normalizeName";

const DEFAULT_STARTING_LIFE = 40;
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 6;
const MIN_COMMANDERS = 1;
const MAX_COMMANDERS = 2;

export interface NewGame {
  readonly id: string;
  readonly startedAt: Time;
  readonly players: readonly Player[];
  readonly firstPlayerId: string;
  /** 40 when left out. */
  readonly startingLife?: number;
}

/** Creates a game with no events yet, or says why the data is refused. */
export function createGame(newGame: NewGame): GameResult {
  const game: Game = {
    id: newGame.id,
    startedAt: newGame.startedAt,
    startingLife: newGame.startingLife ?? DEFAULT_STARTING_LIFE,
    players: newGame.players.map(cleanPlayer),
    firstPlayerId: newGame.firstPlayerId,
    events: [],
  };

  const reason = findProblem(game);
  return reason ? { ok: false, reason } : { ok: true, game };
}

/**
 * Cleans the names. It also copies the data, so that changing the original
 * objects later cannot change the game.
 */
function cleanPlayer(player: Player): Player {
  return {
    id: player.id,
    name: normalizeName(player.name),
    commanders: player.commanders.map((commander) => ({
      id: commander.id,
      name: normalizeName(commander.name),
    })),
  };
}

/** Returns the first problem found, or undefined when the game is valid. */
function findProblem(game: Game): RefusalReason | undefined {
  const { players } = game;
  const commanders = players.flatMap((player) => player.commanders);

  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    return "wrong-player-count";
  }
  if (players.some(hasWrongCommanderCount)) return "wrong-commander-count";

  // Players and commanders share one set of IDs, so an ID alone always
  // points to one thing in the game.
  const ids = [...players, ...commanders].map(({ id }) => id);
  if ([game.id, ...ids].some(isEmptyId)) return "empty-id";
  if (hasDuplicates(ids)) return "duplicate-id";

  if (players.some(({ name }) => name === "")) return "empty-player-name";
  if (commanders.some(({ name }) => name === "")) return "empty-commander-name";
  // Not toLocaleLowerCase: its result depends on the language of the phone.
  if (hasDuplicates(players.map(({ name }) => name.toLowerCase()))) {
    return "duplicate-player-name";
  }

  if (!players.some(({ id }) => id === game.firstPlayerId)) {
    return "unknown-player";
  }
  if (!isWholeNumber(game.startingLife) || game.startingLife < 1) {
    return "invalid-starting-life";
  }
  if (!isValidTime(game.startedAt)) return "invalid-time";

  return undefined;
}

function hasWrongCommanderCount({ commanders }: Player): boolean {
  return (
    commanders.length < MIN_COMMANDERS || commanders.length > MAX_COMMANDERS
  );
}
