/**
 * Makes the app open without a connection: decision 26 in docs/architecture.md.
 *
 * The browser runs this script next to the pages, not in them. It becomes dist/sw.js, and
 * offlinePlugin.ts puts the two constants below in front of it. It never touches the
 * database with the saved games.
 */

/** Every file of the app, by its path in the folder of the app, with the hash of its content. */
declare const FILES: Readonly<Record<string, string>>;
/** Different for every build in which a file or this script has changed. */
declare const VERSION: string;

/** The types that TypeScript has only for scripts like this one, as far as they are used. */
interface WorkerEvent extends Event {
  waitUntil(work: Promise<unknown>): void;
}
interface WorkerFetchEvent extends WorkerEvent {
  readonly request: Request;
  respondWith(answer: Promise<Response>): void;
}
interface WorkerScope {
  readonly registration: ServiceWorkerRegistration;
  skipWaiting(): Promise<void>;
  addEventListener(
    type: "install" | "activate",
    listener: (event: WorkerEvent) => void,
  ): void;
  addEventListener(
    type: "fetch",
    listener: (event: WorkerFetchEvent) => void,
  ): void;
}

const worker = self as unknown as WorkerScope;
const folder = worker.registration.scope;

// Other sites of the same GitHub account share the storage, and one of them may be
// another komanda in another folder. So the name of each store says whose it is.
const OUR_STORES = `komanda-files ${new URL(folder).pathname} `;
const STORE = OUR_STORES + VERSION;

worker.addEventListener("install", (event) => event.waitUntil(storeFiles()));
worker.addEventListener("activate", (event) =>
  event.waitUntil(removeOldStores()),
);
worker.addEventListener("fetch", (event) => {
  const { method, url } = event.request;
  // Everything else goes to the server as if this script did not exist.
  if (method === "GET" && url.startsWith(folder)) {
    event.respondWith(answer(event.request));
  }
});

/** If this fails, the browser drops this version, keeps the old one and tries again later. */
async function storeFiles() {
  // A store with this name is left from a download that was cut off, or from long ago.
  await caches.delete(STORE);
  const store = await caches.open(STORE);
  try {
    // "reload" does not take a file that the browser still has from before. With the hash,
    // the browser refuses a file of another version, which the server may still give out.
    const requests = Object.entries(FILES).map(
      ([path, integrity]) =>
        new Request(new URL(path, folder), { cache: "reload", integrity }),
    );
    const page = requests.filter(({ url }) => url === folder);
    const others = requests.filter(({ url }) => url !== folder);
    await store.addAll(others);
    // The page comes last, so a store that has it is complete.
    await store.addAll(page);
  } catch (error) {
    await caches.delete(STORE);
    throw error;
  }
  // Use this version from the next opening on, even if the old one is still open in a tab.
  // An open page does not change: it has already loaded all its files.
  await worker.skipWaiting();
}

/**
 * Keeps the version before this one. A page that is loading at this moment may have the
 * old page already, and still ask for its script and its styles.
 */
async function removeOldStores() {
  let hasPrevious = false;
  for (const name of await findOtherStores()) {
    const isComplete = await (
      await caches.open(name)
    ).match(folder, { ignoreVary: true });
    if (isComplete && !hasPrevious) hasPrevious = true;
    else await caches.delete(name);
  }
}

/** The stores of other versions of this app, with the newest first. */
async function findOtherStores() {
  const names = await caches.keys();
  return names
    .filter((name) => name.startsWith(OUR_STORES) && name !== STORE)
    .reverse();
}

async function answer(request: Request): Promise<Response> {
  return (await findStored(request)) ?? fetch(request);
}

/**
 * The scripts and styles have a hash in their name, so a file from the older store can only
 * reach a page of that older version.
 */
async function findStored(request: Request) {
  const url = new URL(request.url);
  url.search = "";
  // The same page under its other address.
  if (url.href === `${folder}index.html`) url.href = folder;
  try {
    for (const name of [STORE, ...(await findOtherStores())]) {
      // Not caches.match(), which looks through the stores of other sites too.
      const store = await caches.open(name);
      const stored = await store.match(url, { ignoreVary: true });
      if (stored) return stored;
    }
  } catch {
    // The storage does not work. The server still may.
  }
}
