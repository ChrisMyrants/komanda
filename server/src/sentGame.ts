import { assertNever } from "../../src/game/assertNever";
import type { Game, GameEvent } from "../../src/game/game";
import { findGameEnd } from "../../src/game/gameStatus";
import { hasGameShape } from "../../src/game/hasGameShape";
import { isNote } from "../../src/game/note";
import { Refusal } from "./refusal";
import { maxGameBytes, readFields } from "./requests";

/** A finished game, checked and ready to be stored. */
export interface SentGame {
  readonly id: string;
  readonly revision: number;
  readonly version: number;
  /** As JSON, with only the fields that a game has. */
  readonly game: string;
  /** As JSON too. Null without a note. */
  readonly note: string | null;
}

/** Raise it together with RECORD_VERSION in src/storage/gameRecord.ts, and publish it first. */
const knownVersion = 1;

/** The app makes IDs of 32 characters. */
const maxIdLength = 100;

/** The ID in the address, where a browser writes special characters as %2F and so on. */
export function readGameId(encoded = ""): string {
  let id: string;
  try {
    id = decodeURIComponent(encoded);
  } catch {
    throw new Refusal(400, "not-valid");
  }
  if (id === "" || id.length > maxIdLength) throw new Refusal(400, "not-valid");
  return id;
}

/**
 * Checks the form of a game, but not the rules: decision 40 in docs/architecture.md. The phones
 * that get it check them.
 */
export function readSentGame(body: Uint8Array, id: string): SentGame {
  const { revision, version, game, note } = readFields(body);
  if (
    !isRevision(revision) ||
    version !== knownVersion ||
    !hasGameShape(game) ||
    game.id !== id ||
    findGameEnd(game) === undefined ||
    (note !== undefined && !isNote(note))
  ) {
    throw new Refusal(400, "not-valid");
  }
  const json = JSON.stringify(onlyKnownFields(game));
  // JSON can become longer when it is written again: 1e20 becomes 100000000000000000000.
  if (new TextEncoder().encode(json).length > maxGameBytes) {
    throw new Refusal(413, "too-large");
  }
  return {
    id,
    revision,
    version,
    game: json,
    // As in the app, an empty note is no note.
    note: note ? JSON.stringify(note) : null,
  };
}

function isRevision(data: unknown): data is number {
  return Number.isSafeInteger(data) && Number(data) >= 1;
}

/**
 * hasGameShape lets additional fields through. They could be anything, also something private,
 * so this copies only the fields that it knows, at every level.
 */
function onlyKnownFields(game: Game): Game {
  return {
    id: game.id,
    startedAt: finite(game.startedAt),
    startingLife: finite(game.startingLife),
    players: game.players.map(({ id, name, commanders }) => ({
      id,
      name,
      commanders: commanders.map(({ id, name }) => ({ id, name })),
    })),
    firstPlayerId: game.firstPlayerId,
    events: game.events.map(onlyKnownEventFields),
  };
}

function onlyKnownEventFields(event: GameEvent): GameEvent {
  const { id, type } = event;
  const time = finite(event.time);
  switch (type) {
    case "life-change":
    case "poison-change":
      return {
        id,
        time,
        type,
        playerId: event.playerId,
        amount: finite(event.amount),
      };
    case "commander-damage":
      return {
        id,
        time,
        type,
        commanderId: event.commanderId,
        playerId: event.playerId,
        amount: finite(event.amount),
      };
    case "elimination":
    case "concession":
      return { id, time, type, playerId: event.playerId };
    case "game-end":
      return event.result === "win"
        ? { id, time, type, result: event.result, winnerId: event.winnerId }
        : { id, time, type, result: event.result };
    default:
      return assertNever(event);
  }
}

/** JSON reads 1e999 as Infinity, but writes Infinity as null, and the game would be damaged. */
function finite(value: number): number {
  if (!Number.isFinite(value)) throw new Refusal(400, "not-valid");
  return value;
}
