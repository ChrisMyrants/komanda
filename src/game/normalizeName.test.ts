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
