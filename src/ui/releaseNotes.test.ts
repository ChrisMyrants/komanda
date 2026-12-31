import { describe, expect, test } from "vitest";
import notes from "../../docs/release-notes.md?raw";
import lockFile from "../../package-lock.json?raw";
import { version } from "../../package.json";
import { readReleaseNotes } from "./releaseNotes";

describe("the real files", () => {
  test("the notes can be shown, and the newest are for this version", () => {
    const releases = readReleaseNotes(notes, version);
    expect(releases[0].version).toBe(version);
    const headings = notes.match(/^## .+$/gm);
    expect(releases.map(({ version }) => `## ${version}`)).toEqual(headings);
    expect(releases.at(-1)?.version).toBe("1.0.0");
  });

  test("the lock file has the same version", () => {
    const lock = JSON.parse(lockFile);
    expect([lock.version, lock.packages[""].version]).toEqual([
      version,
      version,
    ]);
  });
});

const TITLE = "# Release notes\n\nWhat is new.\n\n";

/** One version with this text. */
function read(text: string) {
  return readReleaseNotes(`${TITLE}## 1.0.0\n\n${text}\n`, "1.0.0")[0].blocks;
}

/** These versions, each with a text. */
function readVersions(versions: string[], appVersion: string) {
  const parts = versions.map((version) => `## ${version}\n\nText.\n`);
  return readReleaseNotes(TITLE + parts.join("\n"), appVersion);
}

test("paragraphs, lists and bold text, also over several lines", () => {
  expect(
    read(
      [
        "One **bold",
        "word**, and more.",
        "",
        "Two: 21 (all).",
        "- **First**",
        "- Second",
        "  goes on",
        "",
        "Three",
      ].join("\n"),
    ),
  ).toEqual([
    {
      type: "paragraph",
      text: [
        { words: "One ", bold: false },
        { words: "bold word", bold: true },
        { words: ", and more.", bold: false },
      ],
    },
    { type: "paragraph", text: [{ words: "Two: 21 (all).", bold: false }] },
    {
      type: "list",
      items: [
        [{ words: "First", bold: true }],
        [{ words: "Second goes on", bold: false }],
      ],
    },
    { type: "paragraph", text: [{ words: "Three", bold: false }] },
  ]);
});

test("versions are compared as numbers", () => {
  const versions = ["2.0.0", "1.10.0", "1.9.1", "1.9.0"];
  expect(readVersions(versions, "2.0.0").map(({ version }) => version)).toEqual(
    versions,
  );
});

test.each([
  ["no notes for the app", ["1.0.0"], "1.1.0", "1.1.0, the version of the app"],
  ["no versions at all", [], "1.0.0", "has no notes"],
  ["newer notes than the app", ["1.1.0", "1.0.0"], "1.0.0", "newer than"],
  ["a version twice", ["1.1.0", "1.0.0", "1.1.0"], "1.1.0", "twice"],
  ["the same twice in a row", ["1.0.0", "1.0.0"], "1.0.0", "twice"],
  ["the oldest first", ["1.0.0", "1.1.0"], "1.1.0", "must come before"],
  ["an order as words", ["1.9.0", "1.10.0"], "1.9.0", "must come before"],
  ["half a version", ["1.0"], "1.0", "is not a version"],
  ["a name of a version", ["v1.0.0"], "v1.0.0", "is not a version"],
])("refuses %s", (_, versions, appVersion, message) => {
  expect(() => readVersions(versions, appVersion)).toThrow(message);
});

test.each([
  ["the newest", "## 1.1.0\n\n## 1.0.0\n\nText.\n", "1.1.0"],
  ["the oldest", "## 1.1.0\n\nText.\n\n## 1.0.0\n", "1.0.0"],
])("refuses a version without text: %s", (_, parts, empty) => {
  expect(() => readReleaseNotes(TITLE + parts, "1.1.0")).toThrow(
    `${empty} has no text`,
  );
});

const UNSUPPORTED = [
  ["another heading", "### Fixes"],
  ["a title", "# Fixes"],
  ["an underlined heading", "Fixes\n---"],
  ["an underlined title", "Fixes\n==="],
  ["a line", "Text\n\n- - -"],
  ["a list with stars", "* Text"],
  ["a list with plus signs", "+ Text"],
  ["a list with numbers", "1. Text"],
  ["a list in a list", "- Text\n  - Text"],
  ["a list in an item", "- - Text"],
  ["an item without text", "- Text\n-"],
  ["a second paragraph in an item", "- Text\n\n  Text"],
  ["a list with boxes", "- [ ] Text"],
  ["a block of code", "```\nText\n```"],
  ["an indented block of code", "    Text"],
  ["code", "Use `npm test`"],
  ["a quote", "> Text"],
  ["a table", "| a | b |"],
  ["HTML", "One<br>two"],
  ["a sign of HTML", "One &amp; two"],
  ["a link", "[Text](page)"],
  ["an address", "See https://example.com"],
  ["an address without its start", "See www.example.com"],
  ["a picture as a word", "Text :tada:"],
  ["text in italics", "A *word*"],
  ["text in italics with underscores", "A _word_"],
  ["bold with underscores", "A __word__"],
  ["bold and italic", "A ***word***"],
  ["crossed out text", "A ~~word~~"],
  ["an escaped sign", "A \\- sign"],
  ["bold that does not end", "A **word"],
  ["bold with a space inside", "A ** word**"],
  ["bold inside a word", "A wo**rd**"],
  ["bold that ends inside a word", "A **wo**rd"],
  ["bold without text", "A **** word"],
  ["bold after bold", "**One****two**"],
  ["a break at the end of a line", "One  \ntwo"],
];

test.each(UNSUPPORTED)("refuses %s", (_, text) => {
  expect(() => read(text)).toThrow();
  // Not only in the first line, and not only in a paragraph.
  expect(() => read(`Text.\n\n${text}`)).toThrow();
});

test("refuses it in the words below the title too", () => {
  expect(() =>
    readReleaseNotes("# Notes\n\nA _word_\n\n## 1.0.0\n\nText", "1.0.0"),
  ).toThrow();
});
