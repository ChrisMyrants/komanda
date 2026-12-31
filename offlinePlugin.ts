import { transformWithOxc, type Plugin } from "vite";

const SOURCE = "src/serviceWorker.ts";

/**
 * After the build, writes dist/sw.js: src/serviceWorker.ts with the list of all files in
 * dist/ and their hashes. The browser takes a changed sw.js as a new version of the app, so
 * a change in any file must change it, and this list does that.
 */
export function offlinePlugin(): Plugin {
  let root = "";
  let target: string[] = [];
  return {
    name: "komanda-offline",
    apply: "build",
    configResolved(config) {
      root = config.root;
      target = [config.build.target || []].flat();
    },
    // The files are read from the disk, because those of public/ do not pass through here.
    writeBundle: {
      order: "post",
      sequential: true,
      async handler({ dir: outDir = "" }) {
        const { fs } = this;

        async function listFiles(folder = ""): Promise<string[]> {
          const entries = await fs.readdir(`${outDir}/${folder}`, {
            withFileTypes: true,
          });
          const lists = entries.map((entry) => {
            const path = folder + entry.name;
            return entry.isDirectory() ? listFiles(`${path}/`) : [path];
          });
          return (await Promise.all(lists)).flat().sort();
        }

        const files: Record<string, string> = {};
        for (const path of await listFiles()) {
          const hash = await hashOf(await fs.readFile(`${outDir}/${path}`));
          // People open the folder, so the page is stored under that address.
          files[path === "index.html" ? "" : path] = hash;
        }
        const source = await fs.readFile(`${root}/${SOURCE}`, {
          encoding: "utf8",
        });
        const { code } = await transformWithOxc(source, SOURCE, {
          target,
          sourcemap: false,
        });
        const list = `const FILES = ${JSON.stringify(files, null, 2)};\n`;
        const version = await hashOf(new TextEncoder().encode(list + code));
        await fs.writeFile(
          `${outDir}/sw.js`,
          `${list}const VERSION = ${JSON.stringify(version)};\n${code}`,
        );
      },
    },
  };
}

/** In the form that browsers expect for the check of a file. */
async function hashOf(content: Uint8Array) {
  const hash = await crypto.subtle.digest("SHA-256", new Uint8Array(content));
  return `sha256-${btoa(String.fromCharCode(...new Uint8Array(hash)))}`;
}
