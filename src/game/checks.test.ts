import { expect, test } from "vitest";
import { isWholeNumber } from "./checks";

const LARGEST = Number.MAX_SAFE_INTEGER;

test.each([0, 1, -1, LARGEST, -LARGEST])("%d is a whole number", (value) => {
  expect(isWholeNumber(value)).toBe(true);
});

// Beyond the largest safe number, JavaScript skips some whole numbers.
test.each([LARGEST + 1, -LARGEST - 1, 0.5, NaN, Infinity, -Infinity])(
  "%d is refused",
  (value) => {
    expect(isWholeNumber(value)).toBe(false);
  },
);
