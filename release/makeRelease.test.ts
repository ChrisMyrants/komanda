import { expect, test } from "vitest";
import { findMissing, makeRelease, type Run } from "./makeRelease.ts";

const HERE = "a".repeat(40);
const ELSEWHERE = "b".repeat(40);
const OLD = { "v1.0.0": ELSEWHERE };
const RELEASE = { version: "1.1.0", commit: HERE, notes: "New.\n" };

/** Stands in for GitHub. It keeps the tags and releases, and notes what changes them. */
function gitHub(tags: Record<string, string>, releases: string[]) {
  const state = { tags: { ...tags }, releases: [...releases] };
  const changes: { args: readonly string[]; input?: string }[] = [];
  const run: Run = (program, args, input) => {
    const command = [program, ...args].join(" ");
    if (command === "git ls-remote --tags origin") {
      return Object.entries(state.tags)
        .map(([tag, commit]) => `${commit}\trefs/tags/${tag}\n`)
        .join("");
    }
    if (command.startsWith("gh release list --exclude-drafts ")) {
      return JSON.stringify(state.releases.map((tagName) => ({ tagName })));
    }
    changes.push({ args, input });
    if (command.startsWith("gh api --method POST ")) {
      const field = (name: string) =>
        args.find((arg) => arg.startsWith(`${name}=`))!.slice(name.length + 1);
      const tag = field("ref").replace("refs/tags/", "");
      if (tag in state.tags) throw new Error("Reference already exists");
      state.tags[tag] = field("sha");
      return "{}";
    }
    if (command.startsWith("gh release create ")) {
      if (!(args[2] in state.tags)) throw new Error("tag doesn't exist");
      state.releases.push(args[2]);
      return "";
    }
    throw new Error(`Unknown command: ${command}`);
  };
  return { state, changes, run };
}

test("a new version gets its tag, then its release", () => {
  const { state, changes, run } = gitHub(OLD, ["v1.0.0"]);
  expect(makeRelease(RELEASE, run)).toHaveLength(2);
  expect(state.tags).toEqual({ ...OLD, "v1.1.0": HERE });
  expect(state.releases).toEqual(["v1.0.0", "v1.1.0"]);
  expect(changes).toEqual([
    {
      args: [
        "api",
        "--method",
        "POST",
        "repos/{owner}/{repo}/git/refs",
        "-f",
        "ref=refs/tags/v1.1.0",
        "-f",
        `sha=${HERE}`,
      ],
    },
    {
      args: [
        "release",
        "create",
        "v1.1.0",
        "--verify-tag",
        "--title",
        "komanda 1.1.0",
        "--notes-file",
        "-",
      ],
      input: "New.\n",
    },
  ]);
});

test("a second run on the same commit changes nothing", () => {
  const { changes, run } = gitHub(OLD, ["v1.0.0"]);
  makeRelease(RELEASE, run);
  const before = [...changes];
  expect(makeRelease(RELEASE, run)).toEqual([]);
  expect(changes).toEqual(before);
});

test("a run that broke off after the tag is completed", () => {
  const { state, changes, run } = gitHub({ ...OLD, "v1.1.0": HERE }, []);
  expect(makeRelease(RELEASE, run)).toHaveLength(1);
  expect(changes).toHaveLength(1);
  expect(state.releases).toEqual(["v1.1.0"]);
});

test("a tag on another commit stops it", () => {
  const { changes, run } = gitHub({ "v1.1.0": ELSEWHERE }, []);
  expect(() => makeRelease(RELEASE, run)).toThrow("already released");
  expect(changes).toEqual([]);
});

/** Somebody makes the tag after the last look and before our own try. */
function withTagInBetween(commit: string) {
  const github = gitHub(OLD, []);
  const run: Run = (program, args, input) => {
    if (args[0] === "api") github.state.tags["v1.1.0"] = commit;
    return github.run(program, args, input);
  };
  return { ...github, run };
}

test("a tag that appears on another commit in the last moment stops it", () => {
  const { state, run } = withTagInBetween(ELSEWHERE);
  expect(() => makeRelease(RELEASE, run)).toThrow("already released");
  expect(state.releases).toEqual([]);
  expect(state.tags["v1.1.0"]).toBe(ELSEWHERE);
});

test("a tag that appears on this commit in the last moment is used", () => {
  const { state, run } = withTagInBetween(HERE);
  makeRelease(RELEASE, run);
  expect(state.releases).toEqual(["v1.1.0"]);
});

test.each(["git", "api", "list", "create"])(
  "an error of %s is not taken for an answer",
  (part) => {
    const { state, run } = gitHub(OLD, []);
    const failing: Run = (program, args, input) => {
      if (program === part || args[0] === part || args[1] === part) {
        throw new Error("no connection");
      }
      return run(program, args, input);
    };
    expect(() => makeRelease(RELEASE, failing)).toThrow("no connection");
    expect(state.releases).toEqual([]);
  },
);

test("looking at what is missing changes nothing", () => {
  const { changes, run } = gitHub(OLD, ["v1.0.0"]);
  expect(findMissing(RELEASE, run)).toEqual({ tag: true, release: true });
  expect(changes).toEqual([]);
});
