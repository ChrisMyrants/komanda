import type { Commander, Game, GameEvent, Player } from "./game";

/**
 * Checks that unknown data has the shape of a game: every field is there and has
 * the right type. The rules, such as "a player must exist", come later and are in
 * readGame. They could throw if a text stood where they expect a list.
 *
 * `data is Game` tells TypeScript what a `true` means: from then on, it treats the
 * data as a game.
 */
export function hasGameShape(data: unknown): data is Game {
  return (
    isObject(data) &&
    isText(data.id) &&
    isNumber(data.startedAt) &&
    isNumber(data.startingLife) &&
    isListOf(data.players, isPlayer) &&
    isText(data.firstPlayerId) &&
    isListOf(data.events, isEvent)
  );
}

function isPlayer(data: unknown): data is Player {
  return (
    isObject(data) &&
    isText(data.id) &&
    isText(data.name) &&
    isListOf(data.commanders, isCommander)
  );
}

function isCommander(data: unknown): data is Commander {
  return isObject(data) && isText(data.id) && isText(data.name);
}

function isEvent(data: unknown): data is GameEvent {
  return (
    isObject(data) &&
    isText(data.id) &&
    isNumber(data.time) &&
    hasFieldsOfType(data)
  );
}

/** A type that this version does not know is refused. */
function hasFieldsOfType(event: UnknownObject): boolean {
  switch (event.type) {
    case "life-change":
    case "poison-change":
      return isText(event.playerId) && isNumber(event.amount);
    case "commander-damage":
      return (
        isText(event.playerId) &&
        isText(event.commanderId) &&
        isNumber(event.amount)
      );
    case "elimination":
    case "concession":
      return isText(event.playerId);
    case "game-end":
      return event.result === "win"
        ? isText(event.winnerId)
        : event.result === "draw" && !("winnerId" in event);
    default:
      return false;
  }
}

type UnknownObject = Readonly<Record<string, unknown>>;

function isObject(data: unknown): data is UnknownObject {
  return typeof data === "object" && data !== null;
}

function isText(data: unknown): data is string {
  return typeof data === "string";
}

function isNumber(data: unknown): data is number {
  return typeof data === "number";
}

function isListOf<Item>(
  data: unknown,
  isItem: (item: unknown) => item is Item,
): data is Item[] {
  return Array.isArray(data) && data.every(isItem);
}
