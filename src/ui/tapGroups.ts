import type { GameEvent, Time } from "../game/game";

/** How long a group waits for another tap on the same thing. */
export const TAP_WAIT_MS = 1500;

/**
 * The events that are made with quick taps: changes of life, commander damage
 * and poison. One tap already has the shape of an event, with an amount of 1 or
 * -1, and so has a group of taps: its amount is the sum, which is never 0, and
 * its time is that of the last tap. When a group is finished, it is the event.
 */
export type TapEvent = Extract<GameEvent, { amount: number }>;

/**
 * Adds a tap to the group it belongs to, or starts a new one. The groups are
 * always in the order of their last tap, so the one just tapped goes to the end.
 */
export function addTap(
  groups: readonly TapEvent[],
  tap: TapEvent,
): readonly TapEvent[] {
  const group = groups.find((group) => belongTogether(group, tap));
  const others = groups.filter((other) => other !== group);
  const amount = (group?.amount ?? 0) + tap.amount;
  if (amount === 0) return others;

  // The group keeps the ID of its first tap.
  return [...others, { ...tap, id: group?.id ?? tap.id, amount }];
}

/** One group for the life of a player, one for poison, one per commander. */
function belongTogether(a: TapEvent, b: TapEvent): boolean {
  return (
    a.type === b.type &&
    a.playerId === b.playerId &&
    commanderOf(a) === commanderOf(b)
  );
}

function commanderOf(tap: TapEvent): string | undefined {
  return tap.type === "commander-damage" ? tap.commanderId : undefined;
}

/** The moment when the group is finished, unless another tap comes first. */
export function finishTime({ time }: TapEvent): Time {
  return time + TAP_WAIT_MS;
}

/** The change of life that is waiting for this player, or 0. */
export function waitingAmount(
  groups: readonly TapEvent[],
  playerId: string,
): number {
  const group = groups.find(
    (group) => group.type === "life-change" && group.playerId === playerId,
  );
  return group?.amount ?? 0;
}
