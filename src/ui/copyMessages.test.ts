import { expect, test } from "vitest";
import type { FileProblem } from "../storage/gameStorage";
import { describeCopy, describeImport } from "./copyMessages";

test.each([
  [1, 0, 0, "1 game was added."],
  [12, 0, 0, "12 games were added."],
  [0, 1, 0, "No games were added. 1 game was already here and did not change."],
  [
    0,
    5,
    0,
    "No games were added. 5 games were already here and did not change.",
  ],
  [0, 0, 1, "No games were added. 1 game could not be read and was not added."],
  [
    2,
    3,
    4,
    "2 games were added. 3 games were already here and did not change. 4 games could not be read and were not added.",
  ],
  [0, 0, 0, "There are no games in this file."],
])(
  "%i added, %i already here, %i not readable",
  (added, alreadyHere, unreadable, words) => {
    expect(
      describeImport({ type: "loaded", added, alreadyHere, unreadable }),
    ).toEqual({ words, isProblem: false });
  },
);

test.each<[FileProblem, RegExp]>([
  ["not-from-app", /not from komanda.*Nothing was added.*Choose a file/],
  ["damaged", /damaged.*Nothing was added.*Choose another copy/],
  ["empty", /empty.*Nothing was added.*Choose another copy/],
  ["too-large", /larger than 50 MB.*Nothing was added.*Choose a file/],
  ["newer-version", /newer version.*Nothing was added.*open it again/],
  ["not-readable", /could not open.*Nothing was added.*choose it again/],
])("a refused file says why, and what to do: %s", (problem, words) => {
  const message = describeImport({ type: "refused", problem });
  expect(message.words).toMatch(words);
  expect(message.isProblem).toBe(true);
});

test("a full device is not the same as a device without an answer", () => {
  const failed = describeImport({ type: "failed" });
  expect(failed.words).toMatch(/nothing was added/);
  expect(failed.isProblem).toBe(true);

  const unknown = describeImport({ type: "unknown" });
  expect(unknown.words).toMatch(/it is not known.*safely load the file again/);
  expect(unknown.words).not.toMatch(/nothing was added/i);
  expect(unknown.isProblem).toBe(true);
});

test("a copy says how many games it has, and whether a change is missing", () => {
  const file = new File([], "komanda-2026-12-30.json");
  const copy = { file, gameCount: 1, isMissingChanges: false };
  expect(describeCopy(copy)).toEqual({
    words:
      "The copy with 1 game is ready. Look for komanda-2026-12-30.json in your downloads.",
    isProblem: false,
  });
  expect(describeCopy({ ...copy, gameCount: 2 }).words).toMatch(
    /^The copy with 2 games is/,
  );

  const missing = describeCopy({ ...copy, isMissingChanges: true });
  expect(missing.words).toMatch(/not saved yet, so it is not in the copy/);
  expect(missing.isProblem).toBe(true);

  expect(describeCopy({ ...copy, gameCount: 0 }).words).toBe(
    "There are no games to save.",
  );
});
