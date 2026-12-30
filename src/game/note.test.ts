import { expect, test } from "vitest";
import { isNote, noteField, shortenNote } from "./note";

test("a note is a text of up to 500 characters", () => {
  expect(isNote("")).toBe(true);
  expect(isNote("x".repeat(500))).toBe(true);
  expect(isNote("x".repeat(501))).toBe(false);
  for (const data of [undefined, null, 5, ["x"], { length: 1 }]) {
    expect(isNote(data)).toBe(false);
  }
});

test("a text that is too long is cut, and then it is a note", () => {
  const longest = "\n".repeat(500);
  expect(shortenNote(longest)).toBe(longest);
  expect(shortenNote(`${longest}x`)).toBe(longest);
  // An emoji counts as 2. One that fits stays whole, and one that does not goes whole.
  expect(shortenNote("🐉".repeat(251))).toBe("🐉".repeat(250));
  expect(shortenNote(`x${"🐉".repeat(250)}`)).toBe(`x${"🐉".repeat(249)}`);
});

test("without a text there is no field for it", () => {
  expect(noteField(undefined)).toStrictEqual({});
  expect(noteField("")).toStrictEqual({});
  expect(noteField(" ")).toStrictEqual({ note: " " });
});
