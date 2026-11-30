import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

function git(root: string, args: string[]): string {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
}

/** Paths from `git status --porcelain`, renames to their new name, without Lastro's own folder. */
function workingTreeFiles(root: string): string[] {
  return git(root, ["status", "--porcelain", "--untracked-files=all"])
    .split("\n")
    .filter(Boolean)
    .map((line) => line.slice(3).split(" -> ").pop() ?? "")
    .map((path) => path.replace(/^"|"$/g, ""))
    .filter((path) => path && !path.startsWith(".lastro/"))
    .slice(0, 2000);
}

const fingerprint = (root: string, file: string) => {
  const path = join(root, file);
  return existsSync(path) ? createHash("sha256").update(readFileSync(path)).digest("hex") : "deleted";
};

/** The content of every changed file in the working tree, taken before a shell command runs. */
export function dirtyFingerprints(root: string): Record<string, string> {
  return Object.fromEntries(workingTreeFiles(root).map((file) => [file, fingerprint(root, file)]));
}

/** Whether a shell command names the file: its path from the repository, from the command's folder, absolute, or a tail of it. */
export function mentions(command: string, file: string, root: string, cwd: string): boolean {
  const absolute = join(root, file);
  const fromCwd = relative(cwd, absolute);
  return (command.match(/[\w@%+=:,./~-]+/g) ?? []).some((token) => {
    const t = token.replace(/^\.\//, "");
    return t === file || t === absolute || t === fromCwd || (t.includes("/") && file.endsWith(`/${t}`));
  });
}

/**
 * The files a shell command changed and names: their content differs from before it ran. Another agent editing
 * the same working tree meanwhile changes files the command does not name, and those stay out.
 */
export function changedByCommand(root: string, before: Record<string, string>, command: string, cwd: string): string[] {
  const files = new Set([...workingTreeFiles(root), ...Object.keys(before)]);
  return [...files].filter((file) => fingerprint(root, file) !== (before[file] ?? null) && mentions(command, file, root, cwd)).sort();
}
