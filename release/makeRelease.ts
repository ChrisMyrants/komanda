import { hasTag } from "./version.ts";

/** Runs a program without a shell, and returns what it prints. Throws if it fails. */
export type Run = (
  program: "git" | "gh",
  args: readonly string[],
  input?: string,
) => string;

export interface NewRelease {
  readonly version: string;
  readonly commit: string;
  readonly notes: string;
}

/** What is still missing on GitHub. Throws if the version belongs to another commit. */
export function findMissing({ version, commit }: NewRelease, run: Run) {
  return {
    tag: !hasTag(readRemoteTags(run), version, commit),
    release: !hasRelease(version, run),
  };
}

/**
 * Makes the tag and the release, as far as they are missing, so it can be repeated after
 * it broke off. Returns what it made.
 */
export function makeRelease(release: NewRelease, run: Run): string[] {
  const { version, commit, notes } = release;
  const tag = `v${version}`;
  const missing = findMissing(release, run);
  const made: string[] = [];

  if (missing.tag) {
    try {
      // GitHub refuses this if the tag exists. "gh release create" would not: it would
      // quietly take a tag that somebody made on another commit since the first check.
      run("gh", [
        ...["api", "--method", "POST", "repos/{owner}/{repo}/git/refs"],
        ...["-f", `ref=refs/tags/${tag}`, "-f", `sha=${commit}`],
      ]);
    } catch (error) {
      // Goes on only if the tag is there after all, and on this commit.
      if (!hasTag(readRemoteTags(run), version, commit)) throw error;
    }
    made.push(`the tag ${tag} on ${commit}`);
  }
  if (missing.release) {
    run(
      "gh",
      [
        ...["release", "create", tag, "--verify-tag"],
        ...["--title", `komanda ${version}`, "--notes-file", "-"],
      ],
      notes,
    );
    made.push(`the release "komanda ${version}"`);
  }
  return made;
}

export function readRemoteTags(run: Run): string {
  return run("git", ["ls-remote", "--tags", "origin"]);
}

function hasRelease(version: string, run: Run): boolean {
  const list = run("gh", [
    ...["release", "list", "--exclude-drafts"],
    ...["--limit", "1000", "--json", "tagName"],
  ]);
  const releases: { tagName: string }[] = JSON.parse(list);
  return releases.some(({ tagName }) => tagName === `v${version}`);
}
