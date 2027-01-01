import { execFileSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { readReleaseNotes } from "../src/ui/releaseNotes.ts";
import { compareOnline } from "./compareOnline.ts";
import { findMissing, makeRelease, readRemoteTags } from "./makeRelease.ts";
import { writeNotes } from "./notes.ts";
import { hasTag, readVersion } from "./version.ts";

/**
 * The steps of .github/workflows/publish.yml that are more than one command. Node runs this
 * file as it is, without any installed package. All steps are in one file, so the first job
 * already shows that Node can load the code of the last one.
 *
 * node release/run.ts check-version
 * node release/run.ts compare-online <folder of the build> <address>
 * node release/run.ts make-release            only says what it would do
 * node release/run.ts make-release --publish  makes the tag and the release
 */
const [, , step, ...values] = process.argv;

try {
  if (step === "check-version") await checkVersion();
  else if (step === "compare-online" && values.length === 2) {
    await compare(values[0], values[1]);
  } else if (step === "make-release" && values.length === 0)
    await release(false);
  else if (step === "make-release" && values.join() === "--publish") {
    await release(true);
  } else throw new Error("Unknown step. See the list in release/run.ts.");
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  // In this form GitHub shows it on the page of the run, not only in the log.
  console.log(
    process.env.GITHUB_ACTIONS
      ? `::error::${message.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")}`
      : message,
  );
  process.exitCode = 1;
}

async function checkVersion() {
  const version = await readAppVersion();
  console.log(
    hasTag(readRemoteTags(run), version, readCommit())
      ? `Version ${version} is already released from this commit. It can be published again.`
      : `Version ${version} is new.`,
  );
}

async function compare(folder: string, address: string) {
  const entries = await readdir(folder, {
    recursive: true,
    withFileTypes: true,
  });
  const files = new Map<string, Uint8Array>();
  for (const entry of entries.filter((entry) => entry.isFile())) {
    const path = join(entry.parentPath, entry.name);
    files.set(relative(folder, path), await readFile(path));
  }
  await compareOnline(files, address, {
    fetch: (url) => fetch(url, { signal: AbortSignal.timeout(20_000) }),
    pause: (problems) => {
      console.log(`Not there yet: ${problems.join(", ")}`);
      return new Promise((resolve) => setTimeout(resolve, 15_000));
    },
    now: Date.now,
  });
  console.log(`All ${files.size} files at ${address} are the tested ones.`);
}

async function release(isForReal: boolean) {
  const version = await readAppVersion();
  const file = await readText("docs/release-notes.md");
  // The first one is always the version of the app.
  const notes = writeNotes(readReleaseNotes(file, version)[0]);
  const newRelease = { version, commit: readCommit(), notes };
  if (isForReal) {
    const made = makeRelease(newRelease, run);
    console.log(`Made: ${made.join(" and ") || "nothing, all was there"}.`);
    return;
  }
  const missing = findMissing(newRelease, run);
  console.log(
    `Nothing was changed. Tag missing: ${missing.tag}. Release missing: ${missing.release}.`,
  );
  console.log(`Commit: ${newRelease.commit}\nNotes:\n\n${notes}`);
}

/** The commit this run was started from. On a computer, the one that is checked out. */
function readCommit(): string {
  return process.env.GITHUB_SHA ?? run("git", ["rev-parse", "HEAD"]).trim();
}

async function readAppVersion() {
  return readVersion(await readText("package.json"));
}

async function readText(path: string) {
  const content = await readFile(new URL(`../${path}`, import.meta.url));
  return new TextDecoder().decode(content);
}

/** What a program says about its own problems goes straight to the log. */
function run(program: string, args: readonly string[], input = ""): string {
  return execFileSync(program, args, {
    encoding: "utf8",
    input,
    stdio: ["pipe", "pipe", "inherit"],
  });
}
