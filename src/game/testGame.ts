import { addEvent } from "./addEvent";
import type { DamageByCommander } from "./calculateCommanderDamage";
import type { Totals } from "./calculateTotals";
import type { NewGame } from "./createGame";
import type {
  CommanderDamageEvent,
  ConcessionEvent,
  DrawEvent,
  EliminationEvent,
  Game,
  GameEvent,
  LifeChangeEvent,
  Player,
  PoisonChangeEvent,
  WinEvent,
} from "./game";
import type { GameResult } from "./gameResult";

/** Valid sample data for the tests. Each test changes only what it is about. */

/** Player 1 has the ID "p1", the name "Player 1" and the commander "p1-c1". */
export function samplePlayer(number: number): Player {
  const id = `p${number}`;
  return {
    id,
    name: `Player ${number}`,
    commanders: [{ id: `${id}-c1`, name: `Commander ${number}` }],
  };
}

export function samplePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, index) => samplePlayer(index + 1));
}

/** The same players, where "p1" also has the commander "p1-c2", and so on. */
export function samplePlayersWithTwoCommanders(count: number): Player[] {
  return samplePlayers(count).map((player) => ({
    ...player,
    commanders: [
      ...player.commanders,
      { id: `${player.id}-c2`, name: `Second of ${player.name}` },
    ],
  }));
}

/**
 * A game with six players, the most there can be, so that a test can also look
 * at the players in the middle and at the end.
 */
export function sampleNewGame(changes: Partial<NewGame> = {}): NewGame {
  return {
    id: "game-1",
    startedAt: 1_800_000_000_000,
    players: samplePlayers(6),
    firstPlayerId: "p1",
    ...changes,
  };
}

export function sampleLifeChange(
  changes: Partial<LifeChangeEvent> = {},
): LifeChangeEvent {
  return {
    type: "life-change",
    id: "event-1",
    time: 1_800_000_060_000,
    playerId: "p1",
    amount: -3,
    ...changes,
  };
}

export function sampleCommanderDamage(
  changes: Partial<CommanderDamageEvent> = {},
): CommanderDamageEvent {
  return {
    type: "commander-damage",
    id: "event-1",
    time: 1_800_000_060_000,
    commanderId: "p2-c1",
    playerId: "p1",
    amount: 5,
    ...changes,
  };
}

export function samplePoisonChange(
  changes: Partial<PoisonChangeEvent> = {},
): PoisonChangeEvent {
  return {
    type: "poison-change",
    id: "event-1",
    time: 1_800_000_060_000,
    playerId: "p1",
    amount: 2,
    ...changes,
  };
}

export function sampleElimination(
  changes: Partial<EliminationEvent> = {},
): EliminationEvent {
  return {
    type: "elimination",
    id: "event-1",
    time: 1_800_000_060_000,
    playerId: "p1",
    ...changes,
  };
}

export function sampleConcession(
  changes: Partial<ConcessionEvent> = {},
): ConcessionEvent {
  return {
    type: "concession",
    id: "event-1",
    time: 1_800_000_060_000,
    playerId: "p1",
    ...changes,
  };
}

export function sampleWin(changes: Partial<WinEvent> = {}): WinEvent {
  return {
    type: "game-end",
    id: "event-1",
    time: 1_800_000_060_000,
    result: "win",
    winnerId: "p1",
    ...changes,
  };
}

export function sampleDraw(changes: Partial<DrawEvent> = {}): DrawEvent {
  return {
    type: "game-end",
    id: "event-1",
    time: 1_800_000_060_000,
    result: "draw",
    ...changes,
  };
}

/** One valid event of each of the six types, all with the ID "next". */
export const oneEventOfEachType: readonly GameEvent[] = [
  sampleLifeChange({ id: "next" }),
  sampleCommanderDamage({ id: "next" }),
  samplePoisonChange({ id: "next" }),
  sampleElimination({ id: "next" }),
  sampleConcession({ id: "next" }),
  sampleWin({ id: "next" }),
];

/** Adds the events in order, and gives each one its own ID. */
export function addAll(game: Game, ...events: GameEvent[]): Game {
  return events.reduce(
    (game, event, index) =>
      expectGame(addEvent(game, { ...event, id: `event-${index + 1}` })),
    game,
  );
}

/**
 * Lists only the damage above 0, as "commander > player: amount". The tests can
 * then compare the whole game, and notice damage that lands in a wrong place.
 */
export function listDamage(
  commanderDamage: ReadonlyMap<string, DamageByCommander>,
): string[] {
  return [...commanderDamage].flatMap(([playerId, damage]) =>
    [...damage]
      .filter(([, amount]) => amount !== 0)
      .map(
        ([commanderId, amount]) => `${commanderId} > ${playerId}: ${amount}`,
      ),
  );
}

/** The totals in a short form: life and poison list the players in order. */
export function shortTotals({ life, poison, commanderDamage }: Totals) {
  return {
    life: [...life.values()],
    poison: [...poison.values()],
    damage: listDamage(commanderDamage),
  };
}

/** Returns the game, or fails the test if the data was refused. */
export function expectGame(result: GameResult): Game {
  if (!result.ok) throw new Error(`Refused: ${result.reason}`);
  return result.game;
}
