/**
 * Removes extra spaces from a typed name, so that " Anna " and "Anna"
 * are treated as the same player.
 */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}
