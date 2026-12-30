import type { Time } from "../game/game";

/**
 * Makes the function that writes a moment, such as "30 Dec 2026, 21:30". The month is a
 * word, because 5/6 is not the same day everywhere. Without a time zone it uses the one
 * of the phone. The tests give one, so that they work anywhere.
 */
export function createDateFormat(timeZone?: string): (time: Time) => string {
  // Two formats, because browsers do not agree on what stands between them.
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return (time) => `${date.format(time)}, ${clock.format(time)}`;
}

/** Made once, because making a format is slow and the list has many dates. */
export const formatDate = createDateFormat();
