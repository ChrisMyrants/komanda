/**
 * A small layer over IndexedDB, the database of the browser. IndexedDB works with
 * events. This turns them into promises, so that the rest can use `await`.
 */

/**
 * All sites of the same GitHub account share one storage area, so the name must
 * start with "komanda": decision 18 in docs/architecture.md.
 */
const DATABASE_NAME = "komanda";
/** Raise it to add a store. The version of a saved game is another number. */
const DATABASE_VERSION = 1;

/** One record per game, found by its ID. */
export const GAMES = "games";
/** Single values about the app, such as which game is open. */
export const APP = "app";
/** The tabs that lost a game to another tab: see indexedDbStorage.ts. */
export const ENDED_TABS = "ended-tabs";

/** Longer than any phone needs. A database without an answer must not stop the app. */
export const LONGEST_WAIT_MS = 5000;

let connection: Promise<IDBDatabase> | undefined;

/** Opens the database once, and again only after the connection was lost. */
function connect(): Promise<IDBDatabase> {
  if (!connection) {
    connection = openDatabase();
    // Did not open: the next change tries again.
    connection.catch(() => (connection = undefined));
  }
  return connection;
}

/** The next change opens the database again. */
function disconnect() {
  connection?.then((database) => database.close()).catch(() => {});
  connection = undefined;
}

// `async`, so that an error becomes a rejected promise too: some browsers throw at
// once when saving is switched off, or have no `indexedDB` at all.
async function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
  return new Promise((resolve, reject) => {
    let hasGivenUp = false;
    function giveUp(reason: string) {
      hasGivenUp = true;
      reject(new Error(`Database not opened: ${reason}`));
    }
    const timer = setTimeout(() => giveUp("too slow"), LONGEST_WAIT_MS);

    // Only for a new or older database.
    request.onupgradeneeded = () => {
      request.result.createObjectStore(GAMES, { keyPath: "id" });
      request.result.createObjectStore(APP);
      request.result.createObjectStore(ENDED_TABS);
    };
    // Another tab still uses an older database, and does not let it go.
    request.onblocked = () => giveUp("blocked by another tab");
    request.onerror = () => giveUp(String(request.error));
    request.onsuccess = () => {
      clearTimeout(timer);
      const database = request.result;
      // Too late: nobody waits for it, and it could block another tab.
      if (hasGivenUp) return database.close();
      // Another tab has a newer version of the app and wants to change the
      // database. It has to wait until this tab lets it go.
      database.onversionchange = disconnect;
      // The browser has closed it, for example to free memory.
      database.onclose = disconnect;
      resolve(database);
    };
  });
}

/**
 * Runs `work` as one transaction: everything in it is saved, or nothing, even when
 * the page is closed in the middle. The browser runs transactions that write one
 * after the other, also those of other tabs.
 *
 * In `work`, wait only for `resultOf`. The browser ends a transaction that has
 * nothing to do, so waiting for anything else would end it too early.
 *
 * `limit` stops the transaction and fails, so that it does nothing any more later.
 *
 * "keep-connection" is for work that may be stopped just before a save. The next saves
 * must find the connection open: a page can be closed while they wait for a new one.
 */
export async function runTransaction<Result>(
  mode: IDBTransactionMode,
  work: (transaction: IDBTransaction) => Promise<Result>,
  limit?: AbortSignal,
  afterFailure: "reconnect" | "keep-connection" = "reconnect",
): Promise<Result> {
  const transaction = await startTransaction(mode);
  limit?.throwIfAborted();
  const finished = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Transaction stopped"));
    limit?.addEventListener("abort", () => {
      stop(transaction);
      // Without waiting for "abort": this database may never answer again.
      reject(new Error("Transaction too slow"));
    });
  });
  // Without this, half of the work would be saved when the other half fails.
  const working = work(transaction).catch((error: unknown) => {
    stop(transaction);
    throw error;
  });

  try {
    // Only "complete" means that it is saved.
    const [result] = await Promise.all([working, finished]);
    return result;
  } catch (error) {
    // The connection itself may be broken, so the next change gets a new one.
    if (afterFailure === "reconnect") disconnect();
    throw error;
  }
}

async function startTransaction(mode: IDBTransactionMode) {
  const stores = [GAMES, APP, ENDED_TABS];
  const database = await connect();
  try {
    return database.transaction(stores, mode);
  } catch {
    // An iPhone can cut the connection while the app is in the background, and
    // says so only here. One more try, with a new connection.
    disconnect();
    return (await connect()).transaction(stores, mode);
  }
}

function stop(transaction: IDBTransaction) {
  try {
    transaction.abort();
  } catch {
    // The browser has already stopped it.
  }
}

/** Waits for one request to the database. */
export function resultOf<Result>(request: IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
