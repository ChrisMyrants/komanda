/**
 * Reads docs/release-notes.md, which people also read on GitHub. The app shows only a
 * small part of Markdown: a heading for each version, paragraphs, lists and bold text.
 * Anything else throws an error, so that a test fails before the app shows raw signs.
 */

export interface Release {
  readonly version: string;
  readonly blocks: readonly Block[];
}

export type Block =
  | { readonly type: "paragraph"; readonly text: Text }
  | { readonly type: "list"; readonly items: readonly Text[] };

/** A text in pieces, which are bold or not. */
export type Text = readonly {
  readonly words: string;
  readonly bold: boolean;
}[];

/** A version as it is read: the lines of a text are joined before it is taken apart. */
interface Part {
  readonly version: string;
  readonly blocks: (
    { type: "paragraph"; text: string } | { type: "list"; items: string[] }
  )[];
}

const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** Every other sign could mean something in Markdown. */
const PLAIN_TEXT = /^[\p{L}\p{M}\p{N} .,:;!?'"‘’“”()/%+–—…-]*$/u;

/** Made of plain signs, but GitHub turns these into a link or a picture. */
const LINK_OR_EMOJI = /\/\/|www\.|:[\w+-]+:/i;

/** A list with other signs, a list in a list, or numbers. */
const OTHER_LIST = /^([-+]|\d+[.)])(\s|$)/;

/**
 * The notes of all versions, with the newest first. The newest must be the version of
 * the app, because both are made at the same time.
 */
export function readReleaseNotes(
  markdown: string,
  appVersion: string,
): Release[] {
  const releases = readParts(markdown).map(({ version, blocks }) => {
    if (blocks.length === 0) throw new Error(`${version} has no text`);
    return { version, blocks: blocks.map(readBlock) };
  });

  const versions = releases.map(({ version }) => version);
  versions.forEach((version, index) => {
    if (versions.indexOf(version) < index) {
      throw new Error(`${version} is there twice`);
    }
    if (index > 0 && !isNewer(versions[index - 1], version)) {
      throw new Error(`${version} must come before ${versions[index - 1]}`);
    }
  });
  if (!versions.includes(appVersion)) {
    throw new Error(`${appVersion}, the version of the app, has no notes`);
  }
  if (versions[0] !== appVersion) {
    throw new Error(`${versions[0]} is newer than the app, ${appVersion}`);
  }
  return releases;
}

function readParts(markdown: string): Part[] {
  // The title and the words below it are for GitHub. They follow the same rules.
  const introduction: Part = { version: "", blocks: [] };
  const parts = [introduction];
  let isAfterEmptyLine = true;

  markdown.split(/\r?\n/).forEach((line, index) => {
    const fail = (problem: string) => {
      throw new Error(`Line ${index + 1} ${problem}: ${line}`);
    };
    const { blocks } = parts[parts.length - 1];
    const block = blocks.at(-1);
    const startsText = isAfterEmptyLine;
    isAfterEmptyLine = line === "";
    if (line === "" || (index === 0 && line.startsWith("# "))) return;

    if (line.startsWith("## ")) {
      const version = line.slice(3);
      if (!VERSION.test(version)) fail("is not a version such as 1.0.0");
      parts.push({ version, blocks: [] });
      isAfterEmptyLine = true;
      return;
    }

    const isItem = line.startsWith("- ");
    // The next line of an item stands below its text.
    const isRestOfItem =
      !startsText && block?.type === "list" && line.startsWith("  ");
    const text = isItem || isRestOfItem ? line.slice(2) : line;
    if (text !== text.trim()) fail("has spaces that mean something");
    if (OTHER_LIST.test(text)) fail("is a list that the app does not show");
    if (!/[\p{L}\p{N}]/u.test(text)) fail("has no words");

    if (isItem) {
      if (block?.type === "list") block.items.push(text);
      else blocks.push({ type: "list", items: [text] });
    } else if (startsText || !block) {
      blocks.push({ type: "paragraph", text });
    } else if (block.type === "list") {
      block.items.push(`${block.items.pop()} ${text}`);
    } else {
      block.text += ` ${text}`;
    }
  });
  // Also finds mistakes in the introduction, which the app does not show.
  introduction.blocks.forEach(readBlock);
  return parts.slice(1);
}

function readBlock(block: Part["blocks"][number]): Block {
  return block.type === "list"
    ? { type: "list", items: block.items.map(readText) }
    : { type: "paragraph", text: readText(block.text) };
}

function readText(text: string): Text {
  // Every second piece is between two "**".
  const pieces = text.split("**");
  // The start and the end of the text count as a space.
  const padded = ` ${text} `.split("**");
  pieces.forEach((piece, index) => {
    if (!PLAIN_TEXT.test(piece) || LINK_OR_EMOJI.test(piece)) {
      throw new Error(`The app does not show all signs of this text: ${text}`);
    }
    if (index % 2 === 0) return;
    // The same rules as on GitHub, or stricter: otherwise "**" is not bold there.
    const isBold =
      piece !== "" &&
      piece === piece.trim() &&
      /[ (]$/.test(padded[index - 1]) &&
      /^[ .,:;!?)]/.test(padded[index + 1] ?? "");
    if (!isBold) throw new Error(`"**" does not make bold text here: ${text}`);
  });
  return pieces
    .map((words, index) => ({ words, bold: index % 2 === 1 }))
    .filter(({ words }) => words !== "");
}

function isNewer(version: string, other: string): boolean {
  const numbers = version.split(".").map(Number);
  const others = other.split(".").map(Number);
  const different = numbers.findIndex((n, index) => n !== others[index]);
  return numbers[different] > others[different];
}
