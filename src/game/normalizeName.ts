// Spaces, control characters, and what Unicode says to draw as nothing, such as
// the zero-width space. U+2800 is a braille letter without dots: it looks empty,
// but Unicode does not list it as invisible.
const NOTHING_VISIBLE =
  /^[\s\p{Control}\p{Default_Ignorable_Code_Point}\u2800]*$/u;

/**
 * Removes extra spaces from a typed name, so that " Anna " and "Anna"
 * are treated as the same player.
 *
 * It also brings the text to one Unicode form (NFC). An accented letter can be
 * stored as one character or as a letter plus an accent: they look the same,
 * but JavaScript sees two different texts.
 *
 * A name in which nothing can be seen becomes empty. Inside other names,
 * invisible characters stay: some emoji and languages need them.
 */
export function normalizeName(name: string): string {
  if (NOTHING_VISIBLE.test(name)) return "";
  return name.normalize("NFC").trim().replace(/\s+/g, " ");
}
