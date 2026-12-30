import { expect, type BrowserContext, type Page } from "@playwright/test";
import { button } from "./setupPage";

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

interface DatabaseWithMarks extends Database {
  /** The marks of the tabs that lost a game, as pairs of a game and a tab. */
  marks: string[][];
}

/** Everything that is saved. The page must have opened the app before. */
export async function readDatabase(page: Page): Promise<Database> {
  const { records, openGameId } = await readDatabaseWithMarks(page);
  return { records, openGameId };
}

/** The same, with what the app keeps about tabs. */
export function readDatabaseWithMarks(page: Page): Promise<DatabaseWithMarks> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open("komanda");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const transaction = database.transaction([
            "games",
            "app",
            "ended-tabs",
          ]);
          const records = transaction.objectStore("games").getAll();
          const openGameId = transaction.objectStore("app").get("open-game");
          const marks = transaction.objectStore("ended-tabs").getAllKeys();
          transaction.oncomplete = () => {
            database.close();
            resolve({
              records: records.result,
              openGameId: openGameId.result,
              marks: marks.result as string[][],
            });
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

/**
 * Makes reading many games so slow in this page that no read ends by itself, already while
 * the page is loading. Each one keeps its transaction busy, as a long read does, until the
 * test lets it end or the app stops it.
 */
export async function holdReads(page: Page) {
  await page.addInitScript(() => {
    const reads = { waiting: 0, ended: 0, allowed: 0 };
    Object.assign(window, { reads });
    // The app gives up after 5 seconds without an answer. On a slow computer a test needs
    // longer than that, and then it would not test the read any more.
    const { setTimeout } = window;
    window.setTimeout = ((work: () => void, ms?: number) =>
      ms === 5000 ? 0 : setTimeout(work, ms)) as typeof window.setTimeout;
    const stores = IDBObjectStore.prototype;
    const { getAll } = stores;
    stores.getAll = function (...query) {
      const answer = {} as { result: unknown; onsuccess?: () => void };
      const { transaction } = this;
      reads.waiting++;
      // The transaction must stay open, also when the app has nothing more to ask.
      transaction.commit = () => {};
      transaction.addEventListener("complete", () => reads.ended++);
      const goOn = () => {
        if (reads.allowed === 0) {
          this.get("nothing").onsuccess = goOn;
          return;
        }
        reads.allowed--;
        reads.waiting--;
        const request = getAll.apply(this, query);
        request.onsuccess = () => {
          answer.result = request.result;
          answer.onsuccess?.();
        };
      };
      goOn();
      return answer as unknown as IDBRequest<unknown[]>;
    };
  });
  const look = () =>
    page.evaluate(
      () =>
        (window as unknown as { reads: { waiting: number; ended: number } })
          .reads,
    );
  return {
    /** Waits until the app is in the middle of a read. */
    expectReading: () =>
      expect.poll(async () => (await look()).waiting).toBeGreaterThan(0),
    /** How many transactions with a read have ended. */
    countEnded: async () => (await look()).ended,
    /** Lets this many reads end, now or later. */
    letEnd: (count: number) =>
      page.evaluate((count) => {
        const own = window as unknown as { reads: { allowed: number } };
        own.reads.allowed += count;
      }, count),
  };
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

/** A page of the same site without the app, which can look at the database. */
export async function openHelper(page: Page) {
  const helper = await page.context().newPage();
  await helper.route("**/blank", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Blank</p>" }),
  );
  await helper.goto("/blank");
  return helper;
}

/**
 * A new tab with the app that does not go back to the open game, and does not take it.
 * In development React loads the open game twice, so the stand-in stays until the page
 * is there. After a reload the tab does go back to the open game.
 */
export async function openWithoutGame(context: BrowserContext) {
  const page = await context.newPage();
  await page.addInitScript(() => {
    if (sessionStorage.getItem("was-opened")) return;
    const stores = IDBObjectStore.prototype;
    const { get } = stores;
    stores.get = function (key) {
      return get.call(this, key === "open-game" ? "nothing" : key);
    };
    Object.assign(window, { showOpenGame: () => (stores.get = get) });
  });
  await page.goto("/");
  await expect(button(page, "Start game")).toBeVisible();
  await page.evaluate(() => {
    sessionStorage.setItem("was-opened", "yes");
    (window as unknown as { showOpenGame: () => void }).showOpenGame();
  });
  return page;
}
