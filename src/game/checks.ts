/** Small checks shared by the functions that accept data from outside. */

// The latest moment a JavaScript Date can hold, in milliseconds.
const LATEST_TIME = 8_640_000_000_000_000;

/**
 * Also refuses NaN, Infinity and fractions, as well as numbers so large that
 * JavaScript can no longer count them one by one.
 */
export function isWholeNumber(value: number): boolean {
  return Number.isSafeInteger(value);
}

export function isValidTime(time: number): boolean {
  return isWholeNumber(time) && time > 0 && time <= LATEST_TIME;
}

/** An ID made only of spaces counts as empty too. */
export function isEmptyId(id: string): boolean {
  return id.trim() === "";
}

export function hasDuplicates(values: readonly string[]): boolean {
  return new Set(values).size < values.length;
}
