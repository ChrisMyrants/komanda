import { expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { button } from "./setupPage";

/** What the tests do with the file that has a copy of all games. */

export interface TestFile {
  name: string;
  text: string;
}

export const LOADED_ONE = "1 game was added.";

/** A file as the first version writes it, written out here: such files must stay readable. */
export function copyFile(records: unknown[], changes: object = {}): TestFile {
  const content = { app: "komanda", version: 1, games: records, ...changes };
  return { name: "komanda-2026-12-30.json", text: JSON.stringify(content) };
}

/** What the page says about the last copy, or while it is busy with one. */
export function copyStatus(page: Page) {
  return page.locator(".panel-bottom").getByRole("status");
}

export function problem(page: Page) {
  return page.getByRole("alert").getByRole("paragraph");
}

/** Saves a copy with a real download, and returns what is in the file. */
export async function saveCopy(page: Page): Promise<TestFile> {
  const downloading = page.waitForEvent("download");
  await button(page, "Save a copy").tap();
  const download = await downloading;
  await expect(copyStatus(page)).not.toHaveText("Saving a copy…");
  return {
    name: download.suggestedFilename(),
    text: await readFile(await download.path(), "utf8"),
  };
}

/** "Load a copy", and then this file from the list of the phone. A text is a path. */
export async function chooseFile(page: Page, file: TestFile | string) {
  const opening = page.waitForEvent("filechooser");
  await button(page, "Load a copy").tap();
  const chooser = await opening;
  // Otherwise a real browser would not notice when people choose the same file again.
  // Playwright cannot show that: it always reports a change.
  expect(await chooser.element().inputValue()).toBe("");
  if (typeof file === "string") return chooser.setFiles(file);
  await chooser.setFiles({
    name: file.name,
    mimeType: "application/json",
    buffer: Buffer.from(file.text),
  });
}
