import { expect, type Page } from "@playwright/test";
import { cp, readFile, rm } from "node:fs/promises";
import { build, preview, type PreviewServer } from "vite";

/** A site of its own for the tests of offline use, which can change and break. */

/** The folder with each version of the app. The first is the one that is released. */
const versionFolders = new Map([[1, "dist"]]);

/** Builds a newer version, which differs in the page and in its script. */
export async function buildVersion(version: number) {
  const outDir = `test-results/version-${version}`;
  await build({
    logLevel: "error",
    build: { outDir, emptyOutDir: true },
    plugins: [
      {
        name: "test-version",
        transformIndexHtml: (html) =>
          html.replace("<title>komanda", `<title>komanda ${version}`),
        transform: (code, id) =>
          id.endsWith("/src/main.tsx")
            ? `${code}\ndocument.documentElement.dataset.version = "${version}";`
            : undefined,
      },
    ],
  });
  versionFolders.set(version, outDir);
}

/** Checks the page and its script, so a mix of two versions cannot pass. */
export async function expectVersion(page: Page, version: number) {
  await expect(page).toHaveTitle(
    version === 1 ? "komanda" : `komanda ${version}`,
  );
  const mark = page.locator("html");
  if (version === 1) await expect(mark).not.toHaveAttribute("data-version");
  else await expect(mark).toHaveAttribute("data-version", String(version));
}

type Answer =
  | { status: number; text?: string; type?: string }
  /** The connection breaks in the middle of the file. */
  | "cut"
  /** The real file, but only after this. */
  | { after: Promise<void> };

/** What is online now: a copy of the folder of one version. */
const ONLINE = "test-results/online";

export class Site {
  readonly url: string;
  /** What the server gives instead of the real file, by the end of the address. */
  readonly answers = new Map<string, Answer>();
  /** The addresses that got one of these answers. */
  readonly answered: string[] = [];
  /** How long the browser may keep a file, in seconds. GitHub Pages says 600. */
  maxAge = 0;
  private server: PreviewServer | undefined;

  constructor(private readonly base = "/komanda/") {
    this.url = `http://localhost:4175${base}`;
  }

  /** Puts a version online, in the place of the one before. Open requests go on. */
  async publish(version: number) {
    await rm(ONLINE, { recursive: true, force: true });
    await cp(versionFolders.get(version)!, ONLINE, { recursive: true });
    if (this.server) return;
    const { answers, answered } = this;
    this.server = await preview({
      base: this.base,
      logLevel: "error",
      build: { outDir: ONLINE },
      preview: { port: 4175, strictPort: true },
      plugins: [
        {
          name: "test-answers",
          configurePreviewServer: (server) => {
            server.middlewares.use((request, response, next) => {
              const path: string = request.originalUrl ?? "";
              if (this.maxAge > 0) {
                response.setHeader("cache-control", `max-age=${this.maxAge}`);
              }
              const found = [...answers].find(([end]) => path.endsWith(end));
              if (!found) return next();
              answered.push(path);
              const answer = found[1];
              if (answer === "cut") {
                response.writeHead(200, { "content-length": "5000" });
                response.write("cut", () => response.destroy());
                return;
              }
              if ("after" in answer) {
                void answer.after.then(() => next());
                return;
              }
              const { status, text, type = "text/html" } = answer;
              response.writeHead(status, { "content-type": type });
              response.end(text);
            });
          },
        },
      ],
    });
  }

  /** From now on nobody answers at this address, as without a connection. */
  async stop() {
    await this.server?.close();
    this.server = undefined;
  }
}

export function readVersionFile(version: number, path: string) {
  return readFile(`${versionFolders.get(version)!}/${path}`, "utf8");
}

/** Waits until the app is stored, and no newer version is on its way. */
export async function waitUntilStored(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        return (
          registration?.active?.state === "activated" &&
          !registration.installing &&
          !registration.waiting
        );
      }),
    )
    .toBe(true);
}

/** All stores of files at this address, with the oldest first. */
export function storeNames(page: Page) {
  return page.evaluate(() => caches.keys());
}

/** The addresses of all stored files, in all stores. */
export function storedFiles(page: Page) {
  return page.evaluate(async () => {
    const files: string[] = [];
    for (const name of await caches.keys()) {
      const store = await caches.open(name);
      files.push(...(await store.keys()).map(({ url }) => url));
    }
    return files.sort();
  });
}
