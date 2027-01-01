/** The version in the text of package.json. */
export function readVersion(packageFile: string): string {
  const { version } = JSON.parse(packageFile);
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(
      `The version in package.json is not like 1.0.0: ${JSON.stringify(version)}`,
    );
  }
  return version;
}

/**
 * Whether the tag of a version is on this commit. Throws if it is on another one, because
 * then the version is taken. `remoteTags` is what "git ls-remote --tags" prints.
 */
export function hasTag(
  remoteTags: string,
  version: string,
  commit: string,
): boolean {
  const name = `refs/tags/v${version}`;
  const commits = new Map(
    remoteTags
      .split("\n")
      .filter((line) => line !== "")
      .map((line) => {
        const [id, ref] = line.split("\t");
        return [ref, id];
      }),
  );
  // A tag with a text of its own has a second line, which names the commit.
  const tagged = commits.get(`${name}^{}`) ?? commits.get(name);
  if (tagged === undefined) return false;
  if (tagged !== commit) {
    throw new Error(
      `Version ${version} is already released: its tag v${version} is on commit ${tagged}, ` +
        `and this is ${commit}. Raise the version in package.json and add its notes.`,
    );
  }
  return true;
}
