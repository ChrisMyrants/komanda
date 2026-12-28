import { expect, test } from "vitest";
import { normalizeName } from "./normalizeName";

test("removes outer spaces and collapses inner ones", () => {
  expect(normalizeName("  Anna   Maria ")).toBe("Anna Maria");
});
