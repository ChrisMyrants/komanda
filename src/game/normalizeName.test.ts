import { expect, test } from "vitest";
import { normalizeName } from "./normalizeName";

test("removes outer spaces and collapses inner ones", () => {
  expect(normalizeName("  Anna   Maria ")).toBe("Anna Maria");
});

test("collapses every group of spaces, not only the first", () => {
  expect(normalizeName("Anna  Maria   Rossi")).toBe("Anna Maria Rossi");
});

test("gives both Unicode forms of an accented letter the same result", () => {
  expect(normalizeName("Jos\u00e9")).toBe("Jos\u00e9");
  expect(normalizeName("Jose\u0301")).toBe("Jos\u00e9");
});

test("keeps special characters as they were typed", () => {
  // One character that looks like "fi". The NFKC form would split it in two.
  expect(normalizeName("\ufb01")).toBe("\ufb01");
});

test.each([
  { what: "a zero-width space", name: "\u200b" },
  { what: "a zero-width joiner", name: "\u200d" },
  { what: "a word joiner", name: "\u2060" },
  { what: "a soft hyphen", name: "\u00ad" },
  { what: "a Hangul filler", name: "\u3164" },
  { what: "an empty braille letter", name: "\u2800" },
  { what: "a control character", name: "\u0007" },
  { what: "invisible characters and spaces", name: " \u200b \u200b\u2060 " },
])("makes a name with only $what empty", ({ name }) => {
  expect(normalizeName(name)).toBe("");
});

test("keeps the invisible characters inside a visible name", () => {
  // A family: three emoji held together by zero-width joiners.
  const family = "\u{1f468}\u200d\u{1f469}\u200d\u{1f467}";
  expect(normalizeName(family)).toBe(family);
});
