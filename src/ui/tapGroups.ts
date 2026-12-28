import type { Time } from "../game/game";

/** How long a group waits for another tap on the same player. */
export const TAP_WAIT_MS = 1500;

/** One tap on a life button. */
export interface LifeTap {
  /** Becomes the ID of the event, if this tap starts a new group. */
  readonly id: string;
  readonly playerId: string;
  /** 1 or -1. */
  readonly amount: number;
  readonly time: Time;
}

/** Quick taps on one player, which will become one event together. */
export interface TapGroup {
  readonly id: string;
  readonly playerId: string;
  /** The sum of the taps. Never 0: a group that comes back to 0 is dropped. */
  readonly amount: number;
  readonly lastTapAt: Time;
}

/**
 * Adds a tap to the group of its player, or starts a new one. The groups are
 * always in the order of their last tap, so the one just tapped goes to the end.
 */
export function addTap(
  groups: readonly TapGroup[],
  tap: LifeTap,
): readonly TapGroup[] {
  const others = groups.filter(({ playerId }) => playerId !== tap.playerId);
  const group = groups.find(({ playerId }) => playerId === tap.playerId);
  const amount = (group?.amount ?? 0) + tap.amount;
  if (amount === 0) return others;

  return [
    ...others,
    {
      id: group?.id ?? tap.id,
      playerId: tap.playerId,
      amount,
      lastTapAt: tap.time,
    },
  ];
}

/** The moment when the group is finished, unless another tap comes first. */
export function finishTime({ lastTapAt }: TapGroup): Time {
  return lastTapAt + TAP_WAIT_MS;
}

/** The sum that is waiting for this player, or 0. */
export function waitingAmount(
  groups: readonly TapGroup[],
  playerId: string,
): number {
  return groups.find((group) => group.playerId === playerId)?.amount ?? 0;
}
