/**
 * Removes extra spaces from a typed name, so that " Anna " and "Anna"
 * are treated as the same player.
 *
 * It also brings the text to one Unicode form (NFC). An accented letter can be
 * stored as one character or as a letter plus an accent: they look the same,
 * but JavaScript sees two different texts.
 */
export function normalizeName(name: string): string {
  return name.normalize("NFC").trim().replace(/\s+/g, " ");
}
