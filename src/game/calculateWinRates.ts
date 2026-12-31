import { nameKey } from "./findSetupProblems";
import type { Game, Player } from "./game";
import { findGameEnd } from "./gameStatus";

/** How often one player, one commander or one pair of commanders wins. */
export interface WinRate {
  /** Different for every line of a list, also when two lines show the same name. */
  readonly key: string;
  /** In the way it was written in the newest game. For a pair: "Tymna + Thrasios". */
  readonly name: string;
  readonly games: number;
  readonly wins: number;
  /** A whole number from 0 to 100. */
  readonly percent: number;
}

/** The most games first, then the higher win rate, then the name. */
export interface WinRates {
  readonly players: readonly WinRate[];
  readonly commanders: readonly WinRate[];
}

/** What one player adds to a list with one game. */
interface Entry {
  readonly key: string;
  readonly name: string;
  readonly hasWon: boolean;
}

type Counts = Omit<WinRate, "percent">;

/**
 * Takes the games in any order. Games that have not ended do not count: decision 25 in
 * docs/architecture.md.
 */
export function calculateWinRates(games: readonly Game[]): WinRates {
  const players = new Map<string, Counts>();
  const commanders = new Map<string, Counts>();

  // The newest game comes first, so the first way a name is written is the one to show.
  for (const game of games.toSorted(compareNewestFirst)) {
    const end = findGameEnd(game);
    if (!end) continue;
    const winnerId = end.result === "win" ? end.winnerId : undefined;

    addGame(
      players,
      game.players.map(({ id, name }) => ({
        key: nameKey(name),
        name,
        hasWon: id === winnerId,
      })),
    );
    addGame(
      commanders,
      game.players.map((player) => ({
        key: commandersKey(player),
        name: player.commanders.map(({ name }) => name).join(" + "),
        hasWon: player.id === winnerId,
      })),
    );
  }
  return { players: createList(players), commanders: createList(commanders) };
}

/** The ID decides between games of the same moment, so that the order never matters. */
function compareNewestFirst(a: Game, b: Game): number {
  return b.startedAt - a.startedAt || compareTexts(a.id, b.id);
}

/**
 * The same for a pair in either order. It is a list written as text, so a commander with
 * a name like "Tymna + Thrasios" is never taken for a pair.
 */
function commandersKey({ commanders }: Player): string {
  return JSON.stringify(commanders.map(({ name }) => nameKey(name)).toSorted());
}

/** Counts one game once for every key in it, also when two players have the same one. */
function addGame(counts: Map<string, Counts>, entries: readonly Entry[]) {
  for (const key of new Set(entries.map(({ key }) => key))) {
    const same = entries.filter((entry) => entry.key === key);
    const { name, games, wins } = counts.get(key) ?? {
      name: same[0].name,
      games: 0,
      wins: 0,
    };
    const hasWon = same.some((entry) => entry.hasWon);
    counts.set(key, {
      key,
      name,
      games: games + 1,
      wins: hasWon ? wins + 1 : wins,
    });
  }
}

function createList(counts: Map<string, Counts>): WinRate[] {
  return [...counts.values()].toSorted(compareLines).map((line) => ({
    ...line,
    percent: Math.round((100 * line.wins) / line.games),
  }));
}

function compareLines(a: Counts, b: Counts): number {
  return (
    b.games - a.games ||
    // With the same number of games, more wins are a higher win rate.
    b.wins - a.wins ||
    // Always the rules of English: the result must not depend on the language of the phone.
    a.name.localeCompare(b.name, "en") ||
    compareTexts(a.key, b.key)
  );
}

function compareTexts(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
