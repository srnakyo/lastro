/** The CHANGELOG follows Keep a Changelog: what is not released yet waits under "## [Unreleased]". */
const UNRELEASED = "## [Unreleased]";

const heading = (version: string) => new RegExp(`^## \\[${version.replace(/\./g, "\\.")}\\][^\\n]*$`, "m");

/** The notes of one version: the lines under its heading, up to the next version. */
export function releaseNotes(changelog: string, version: string): string | null {
  const match = heading(version).exec(changelog);
  if (!match) return null;
  const rest = changelog.slice(match.index + match[0].length);
  const next = rest.search(/^## \[/m);
  return (next < 0 ? rest : rest.slice(0, next)).trim();
}

/** Turns the unreleased notes into the version's, dated, and leaves an empty Unreleased on top. */
export function cutRelease(changelog: string, version: string, date: string): string {
  if (heading(version).test(changelog)) throw new Error(`the CHANGELOG already has ${version}`);
  if (!changelog.includes(UNRELEASED)) throw new Error(`the CHANGELOG has no "${UNRELEASED}" section`);
  const notes = releaseNotes(changelog.replace(UNRELEASED, "## [__next__]"), "__next__");
  if (!notes) throw new Error("nothing under Unreleased: write what changed before releasing");
  return changelog.replace(UNRELEASED, `${UNRELEASED}\n\n## [${version}] - ${date}`);
}
