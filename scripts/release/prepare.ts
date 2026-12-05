import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compareVersions } from "@lastro/shared";
import { cutRelease, releaseNotes } from "./changelog";
import { versionsIn, writeVersion } from "./files";

const today = () => new Date().toISOString().slice(0, 10);

/** The version a release names, with or without the tag's "v". */
function releaseVersion(raw: string | undefined, usage: string): string {
  const version = raw?.replace(/^v/, "");
  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) throw new Error(usage);
  return version;
}

/** Writes a new version in every file that carries it and dates the CHANGELOG's unreleased notes under it. */
export function prepareRelease(root: string, raw: string | undefined, current: string, date = today()): string {
  const version = releaseVersion(raw, "usage: bun scripts/release.ts <major.minor.patch>");
  if (compareVersions(version, current) <= 0) throw new Error(`${version} is not after the current ${current}`);
  const changelog = join(root, "CHANGELOG.md");
  writeFileSync(changelog, cutRelease(readFileSync(changelog, "utf8"), version, date));
  writeVersion(root, version);
  return version;
}

/** The notes of a tag's release, once every file says its version and the CHANGELOG has them; otherwise what is wrong. */
export function checkRelease(root: string, tag: string | undefined): { version: string; notes: string } {
  const version = releaseVersion(tag, "usage: bun scripts/release-check.ts <tag> [notes file]");
  const wrong = Object.entries(versionsIn(root)).filter(([, v]) => v !== version);
  if (wrong.length) throw new Error(`the tag is ${version} but:\n${wrong.map(([path, v]) => `  ${path} says ${v}`).join("\n")}`);
  const notes = releaseNotes(readFileSync(join(root, "CHANGELOG.md"), "utf8"), version);
  if (!notes) throw new Error(`the CHANGELOG has no notes for ${version}`);
  return { version, notes };
}
