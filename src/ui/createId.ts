/**
 * Makes a random ID of 32 letters and digits.
 *
 * Not `crypto.randomUUID`: it does not exist when the app is opened over plain
 * http, as from a phone on the same network. `getRandomValues` always does.
 */
export function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}
