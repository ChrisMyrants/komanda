import { expect, test } from "vitest";
import { version } from "../package.json";
import packageFile from "../package.json?raw";
import { hasTag, readVersion } from "./version.ts";

const HERE = "a".repeat(40);
const ELSEWHERE = "b".repeat(40);

function tags(...lines: [commit: string, ref: string][]) {
  return lines.map(([commit, ref]) => `${commit}\t${ref}\n`).join("");
}

test("reads the version of the real package.json", () => {
  expect(readVersion(packageFile)).toBe(version);
});

test.each(['{"version":"1.1"}', '{"version":"v1.1.0"}', '{"version":7}', "{}"])(
  "refuses a package.json without a real version: %s",
  (text) => {
    expect(() => readVersion(text)).toThrow("is not like 1.0.0");
  },
);

test("a version without a tag is new, whatever else has a tag", () => {
  expect(hasTag("", "1.1.0", HERE)).toBe(false);
  const others = tags(
    [ELSEWHERE, "refs/tags/v1.0.0"],
    [ELSEWHERE, "refs/tags/v1.1.01"],
    [ELSEWHERE, "refs/tags/v11.1.0"],
    [ELSEWHERE, "refs/tags/1.1.0"],
    [ELSEWHERE, "refs/tags/old/refs/tags/v1.1.0"],
  );
  expect(hasTag(others, "1.1.0", HERE)).toBe(false);
});

test("a tag on this commit is no problem", () => {
  const remote = tags(
    [ELSEWHERE, "refs/tags/v1.0.0"],
    [HERE, "refs/tags/v1.1.0"],
  );
  expect(hasTag(remote, "1.1.0", HERE)).toBe(true);
});

test("a tag on another commit stops, with the version and both commits", () => {
  const check = () =>
    hasTag(tags([ELSEWHERE, "refs/tags/v1.1.0"]), "1.1.0", HERE);
  expect(check).toThrow("Version 1.1.0 is already released");
  expect(check).toThrow(ELSEWHERE);
  expect(check).toThrow(HERE);
});

test("a tag with a text of its own counts for the commit it names", () => {
  const tagged = (commit: string) =>
    tags(["c".repeat(40), "refs/tags/v1.1.0"], [commit, "refs/tags/v1.1.0^{}"]);
  expect(hasTag(tagged(HERE), "1.1.0", HERE)).toBe(true);
  expect(() => hasTag(tagged(ELSEWHERE), "1.1.0", HERE)).toThrow(ELSEWHERE);
});
