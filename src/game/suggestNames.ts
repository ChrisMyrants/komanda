import { nameKey } from "./findSetupProblems";
import type { Game, Player } from "./game";
import { normalizeName } from "./normalizeName";

/** More would not fit above the keyboard of a phone. */
export const MAX_SUGGESTIONS = 5;

/** A name from the saved games. Names with the same key are the same name. */
interface UsedName {
  readonly key: string;
  /** In the way it was written last. */
  readonly name: string;
  /** Simplified for searching: the text from the start of each word to the end. */
  readonly wordStarts: readonly string[];
}

/** Every name in the saved games, prepared once, so that typing stays quick. */
export interface UsedNames {
  /** The most recently used first, like all the lists here. */
  readonly players: readonly UsedName[];
  readonly commanders: readonly UsedName[];
  /** By the key of a player, the keys of the commanders this player used. */
  readonly commandersOf: ReadonlyMap<string, ReadonlySet<string>>;
}

export const NO_USED_NAMES: UsedNames = collectUsedNames([]);

/** Takes the games in any order. */
export function collectUsedNames(games: readonly Game[]): UsedNames {
  // A Map and a Set keep the order in which things were added. So going from the newest
  // game to the oldest is enough to sort everything, and to keep the last spelling.
  const players = new Map<string, UsedName>();
  const commanders = new Map<string, UsedName>();
  const commandersOf = new Map<string, Set<string>>();

  const newestFirst = games.toSorted((a, b) => b.startedAt - a.startedAt);
  for (const player of newestFirst.flatMap((game) => game.players)) {
    const playerKey = addName(players, player.name);
    const own = commandersOf.get(playerKey) ?? new Set();
    commandersOf.set(playerKey, own);
    for (const { name } of player.commanders) {
      own.add(addName(commanders, name));
    }
  }
  return {
    players: [...players.values()],
    commanders: [...commanders.values()],
    commandersOf,
  };
}

/** Does nothing if the name is already there. Returns its key. */
function addName(names: Map<string, UsedName>, name: string): string {
  const key = nameKey(name);
  if (!names.has(key)) {
    names.set(key, { key, name, wordStarts: findWordStarts(name) });
  }
  return key;
}

/** The names to offer for a player of a new game, best first. */
export function suggestPlayerNames(
  used: UsedNames,
  players: readonly Player[],
  playerId: string,
): string[] {
  const others = players.filter(({ id }) => id !== playerId);
  const typed = players.find(({ id }) => id === playerId)?.name ?? "";
  return choose(used.players, typed, others);
}

/** The names to offer for a commander of this player, best first. */
export function suggestCommanderNames(
  used: UsedNames,
  player: Player,
  commanderId: string,
): string[] {
  const { commanders } = player;
  const others = commanders.filter(({ id }) => id !== commanderId);
  const typed = commanders.find(({ id }) => id === commanderId)?.name ?? "";

  // The commanders of this player come first, in the order in which this player used them.
  const ownKeys = used.commandersOf.get(nameKey(player.name)) ?? new Set();
  const byKey = new Map(used.commanders.map((name) => [name.key, name]));
  const own = [...ownKeys].flatMap((key) => byKey.get(key) ?? []);
  const rest = used.commanders.filter(({ key }) => !ownKeys.has(key));
  return choose([...own, ...rest], typed, others);
}

/** Keeps the names that match what is typed, and are not in one of the other fields. */
function choose(
  names: readonly UsedName[],
  typed: string,
  others: readonly { readonly name: string }[],
): string[] {
  const start = simplify(typed);
  const inField = normalizeName(typed);
  const taken = new Set(others.map(({ name }) => nameKey(name)));
  return names
    .filter(
      ({ key, name, wordStarts }) =>
        !taken.has(key) &&
        name !== inField &&
        // Every text starts with an empty one, so an empty field keeps all names.
        wordStarts.some((text) => text.startsWith(start)),
    )
    .slice(0, MAX_SUGGESTIONS)
    .map(({ name }) => name);
}

/**
 * A space, or signs such as "," and "-". An apostrophe is a part of the word: "s" should
 * not find "Yawgmoth's".
 */
const BETWEEN_WORDS = /\s|[^\s\p{Letter}\p{Mark}\p{Number}'’]+/gu;

function findWordStarts(name: string): string[] {
  const text = simplify(name);
  const starts = [...text.matchAll(BETWEEN_WORDS)].map(
    (gap) => gap.index + gap[0].length,
  );
  return [0, ...starts].map((start) => text.slice(start));
}

/** Without capitals and accents, so that "jose" finds "José". */
function simplify(name: string): string {
  // NFD writes an accented letter as the letter and then its accents, which are the
  // characters in this range.
  return normalizeName(name)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
