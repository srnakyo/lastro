import { describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LASTRO_VERSION } from "@lastro/shared";
import { cutRelease, releaseNotes } from "../../scripts/release/changelog";
import { VERSION_FILES, versionsIn } from "../../scripts/release/files";
import { checkRelease, prepareRelease } from "../../scripts/release/prepare";

const CHANGELOG = `# Changelog

## [Unreleased]

### Added

- Something new.

## [0.2.0] - 2026-11-27

### Added

- lastro login.
`;

describe("the CHANGELOG at a release (REQ-VRSN1)", () => {
  it("dates the unreleased notes under the new version and leaves an empty Unreleased on top", () => {
    const cut = cutRelease(CHANGELOG, "0.3.0", "2026-12-05");
    expect(cut).toContain("## [Unreleased]\n\n## [0.3.0] - 2026-12-05\n\n### Added\n\n- Something new.");
    expect(releaseNotes(cut, "0.3.0")).toBe("### Added\n\n- Something new.");
    expect(releaseNotes(cut, "0.2.0")).toBe("### Added\n\n- lastro login.");
    expect(releaseNotes(cut, "0.4.0")).toBeNull();
  });

  it("refuses a version already there and a release with nothing to say", () => {
    expect(() => cutRelease(CHANGELOG, "0.2.0", "2026-12-05")).toThrow("already has 0.2.0");
    expect(() => cutRelease("# Changelog\n\n## [Unreleased]\n\n## [0.2.0] - 2026-11-27\n", "0.3.0", "2026-12-05")).toThrow("nothing under Unreleased");
  });
});

/** A copy of the files a release writes, with this CHANGELOG. */
function releaseRoot(changelog: string) {
  const repo = fileURLToPath(new URL("../..", import.meta.url));
  const root = mkdtempSync(join(tmpdir(), "lastro-release-"));
  for (const file of VERSION_FILES) cpSync(join(repo, file.path), join(root, file.path), { recursive: true });
  writeFileSync(join(root, "CHANGELOG.md"), changelog);
  return root;
}

describe("a release, from the version to its notes (REQ-VRSN1)", () => {
  it("writes the version in every file that carries it, and the tag's check then finds the notes", () => {
    const root = releaseRoot(CHANGELOG);
    expect(() => checkRelease(root, "v9.0.0")).toThrow("packages/cli/package.json says");
    expect(prepareRelease(root, "v9.0.0", LASTRO_VERSION, "2026-12-05")).toBe("9.0.0");
    expect(Object.values(versionsIn(root))).toEqual(VERSION_FILES.map(() => "9.0.0"));
    expect((JSON.parse(readFileSync(join(root, "server.json"), "utf8")) as { packages: { version: string }[] }).packages[0]?.version).toBe("9.0.0");
    expect(checkRelease(root, "v9.0.0")).toEqual({ version: "9.0.0", notes: "### Added\n\n- Something new." });
  });

  it("refuses a version that is not after the current one, a tag that is not a version, and a tag with no notes", () => {
    const root = releaseRoot(CHANGELOG);
    expect(() => prepareRelease(root, "0.1.0", "0.18.0")).toThrow("0.1.0 is not after the current 0.18.0");
    expect(() => prepareRelease(root, "next", "0.18.0")).toThrow("usage: bun scripts/release.ts");
    expect(() => checkRelease(root, undefined)).toThrow("usage: bun scripts/release-check.ts");
    prepareRelease(root, "9.0.0", LASTRO_VERSION, "2026-12-05");
    writeFileSync(join(root, "CHANGELOG.md"), CHANGELOG);
    expect(() => checkRelease(root, "9.0.0")).toThrow("the CHANGELOG has no notes for 9.0.0");
  });

  it("names the registry entry whose npm package says another version", () => {
    const root = releaseRoot(CHANGELOG);
    const entry = JSON.parse(readFileSync(join(root, "server.json"), "utf8")) as { packages: { version: string }[] };
    entry.packages[0] = { ...entry.packages[0], version: "0.0.1" };
    writeFileSync(join(root, "server.json"), JSON.stringify(entry));
    expect(versionsIn(root)["server.json"]).toBe(`${LASTRO_VERSION} (its npm package says 0.0.1)`);
  });
});
