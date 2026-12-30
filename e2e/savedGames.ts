import type { Page } from "@playwright/test";

/**
 * What the tests do with the real database of the browser. They reach it from
 * outside the app, so that a mistake in the app cannot hide itself.
 */

/** A saved game, as far as the tests look into it. */
export interface TestRecord {
  id: string;
  version: number;
  savedBy: string;
  game: { players: { name: string }[]; events: { type: string }[] };
}

interface Database {
  records: TestRecord[];
  openGameId: string | undefined;
}

/** Everything that is saved. The page must have opened the app before. */
export function readDatabase(page: Page): Promise<Database> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open("komanda");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const transaction = database.transaction(["games", "app"]);
          const records = transaction.objectStore("games").getAll();
          const openGameId = transaction.objectStore("app").get("open-game");
          transaction.oncomplete = () => {
            database.close();
            resolve({ records: records.result, openGameId: openGameId.result });
          };
        };
      }),
  );
}

/** Replaces some fields of the only saved game, as a mistake or a newer app would. */
export async function changeRecord(page: Page, changes: object) {
  const { records } = await readDatabase(page);
  const changed = { ...records[0], ...changes };
  await page.evaluate(
    (record) =>
      new Promise<void>((resolve) => {
        const opening = indexedDB.open("komanda");
        opening.onsuccess = () => {
          const transaction = opening.result.transaction("games", "readwrite");
          transaction.objectStore("games").put(record);
          transaction.oncomplete = () => {
            opening.result.close();
            resolve();
          };
        };
      }),
    changed,
  );
  return changed;
}

/** Adds records, or replaces those with the same ID. They can be anything. */
export function putRecords(page: Page, records: object[]) {
  return page.evaluate(
    (records) =>
      new Promise<void>((resolve) => {
        const opening = indexedDB.open("komanda");
        opening.onsuccess = () => {
          const transaction = opening.result.transaction("games", "readwrite");
          for (const record of records) {
            transaction.objectStore("games").put(record);
          }
          transaction.oncomplete = () => {
            opening.result.close();
            resolve();
          };
        };
      }),
    records,
  );
}

/**
 * Makes the database busy from this page, so that every other page has to wait.
 * Returns the function that lets them go on.
 */
export async function keepDatabaseBusy(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const opening = indexedDB.open("komanda");
        opening.onsuccess = () => {
          const transaction = opening.result.transaction(
            ["games", "app"],
            "readwrite",
          );
          const store = transaction.objectStore("app");
          // A transaction lasts for as long as it always has another request.
          const goOn = () => {
            if ("isDatabaseFree" in window) return opening.result.close();
            store.get("nothing").onsuccess = goOn;
          };
          store.get("nothing").onsuccess = () => {
            resolve();
            goOn();
          };
        };
      }),
  );
  return () =>
    page.evaluate(() => void Object.assign(window, { isDatabaseFree: true }));
}

/** From now on every save fails, as on a full phone, or works again. */
export function makeSavingFail(page: Page, fails: boolean) {
  return page.evaluate(setSaving, fails);
}

/** The same, already while the page is loading. */
export function makeSavingFailFromStart(page: Page) {
  return page.addInitScript(setSaving, true);
}

function setSaving(fails: boolean) {
  const stores = IDBObjectStore.prototype;
  const own = window as unknown as { realPut?: typeof stores.put };
  own.realPut ??= stores.put;
  stores.put = fails
    ? () => {
        throw new DOMException("Full", "QuotaExceededError");
      }
    : own.realPut;
}

/** From now on the app never hears that something was saved. */
export function holdBackAnswers(page: Page) {
  return page.evaluate(() => {
    Object.defineProperty(IDBTransaction.prototype, "oncomplete", {
      set() {},
    });
  });
}

/**
 * Keeps the next save of this page from ending. Returns the function that makes it
 * fail, at a moment that the test chooses.
 */
export async function catchNextSave(page: Page) {
  await page.evaluate(() => {
    const transactions = IDBTransaction.prototype;
    const { commit } = transactions;
    transactions.commit = function () {
      transactions.commit = commit;
      const store = this.objectStore("app");
      const goOn = () => (store.get("nothing").onsuccess = goOn);
      goOn();
      Object.assign(window, { failSave: () => this.abort() });
    };
  });
  return () =>
    page.evaluate(() =>
      (window as unknown as { failSave: () => void }).failSave(),
    );
}

/** From now on the app never hears that a change was refused, or that it was stopped. */
export function holdBackRefusals(page: Page) {
  return page.evaluate(() => {
    Object.defineProperty(IDBTransaction.prototype, "onabort", { set() {} });
  });
}

/** What "Clear site data" does in the settings of the browser. */
export async function clearSiteData(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send("Storage.clearDataForOrigin", {
    origin: new URL(page.url()).origin,
    storageTypes: "indexeddb",
  });
}
