/**
 * How long the servers may take. They can give out an old file for 10 minutes, and they
 * do so for every form of the address, so there is no way to ask past them.
 */
export const LIMIT = 12 * 60_000;

/** The files of the tested build, by their path. */
export type Files = ReadonlyMap<string, Uint8Array>;

/** What the comparison needs from outside, so that tests need no server and no time. */
export interface Outside {
  readonly fetch: (address: string) => Promise<Response>;
  /** Waits before the next try. */
  readonly pause: (problems: readonly string[]) => Promise<void>;
  /** In milliseconds. */
  readonly now: () => number;
}

/**
 * Waits until every file online is the one of the tested build, all in the same round.
 * Throws if that takes too long, and names the files that differ.
 */
export async function compareOnline(
  tested: Files,
  address: string,
  { fetch, pause, now }: Outside,
): Promise<void> {
  for (const path of ["index.html", "sw.js"]) {
    if (!tested.has(path)) throw new Error(`The tested build has no ${path}`);
  }
  const folder = address.endsWith("/") ? address : `${address}/`;
  const pages = [...tested].map(([path, content]) => ({ path, content }));
  // People open the folder, which gives the same page.
  pages.push({ path: "", content: tested.get("index.html")! });

  const end = now() + LIMIT;
  for (;;) {
    const answers = await Promise.all(
      pages.map(async ({ path, content }) => {
        const url = new URL(path, folder).href;
        const problem = await findProblem(() => fetch(url), content);
        return problem && `${path || "the page itself"} (${problem})`;
      }),
    );
    const problems = answers.filter((problem) => problem !== undefined);
    if (problems.length === 0) return;
    if (now() >= end) {
      throw new Error(
        `The files online are not the tested ones: ${problems.join(", ")}`,
      );
    }
    await pause(problems);
  }
}

async function findProblem(
  ask: () => Promise<Response>,
  tested: Uint8Array,
): Promise<string | undefined> {
  try {
    const response = await ask();
    if (!response.ok) return `error ${response.status}`;
    const online = new Uint8Array(await response.arrayBuffer());
    const isSame =
      online.length === tested.length &&
      online.every((byte, index) => byte === tested[index]);
    return isSame ? undefined : "other content";
  } catch (error) {
    return `no answer: ${error instanceof Error ? error.message : error}`;
  }
}
