/**
 * What people write about a game after it ended. It is not an event, so undo never
 * touches it: decision 23 in docs/architecture.md.
 */

/**
 * Counted like `text.length` and the `maxLength` of a field: most letters count as 1,
 * a line break as 1, and an emoji as 2 or more.
 */
export const MAX_NOTE_LENGTH = 500;

export function isNote(data: unknown): data is string {
  return typeof data === "string" && data.length <= MAX_NOTE_LENGTH;
}

/**
 * Cuts off what is too long. The field already stops there, but older versions of Safari
 * count an emoji as 1, and a note that is too long could not be opened again.
 */
export function shortenNote(text: string): string {
  if (text.length <= MAX_NOTE_LENGTH) return text;
  // Not in the middle of an emoji, which is stored as two halves.
  const cut = text.slice(0, MAX_NOTE_LENGTH);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

/**
 * The note as a field of a saved game. Without a note there is no field at all, exactly
 * as in the games that were saved before notes existed.
 */
export function noteField(note: string | undefined): { note?: string } {
  return note ? { note } : {};
}
