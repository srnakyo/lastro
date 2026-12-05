import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** A file `lastro setup` writes, as it should end up. */
export interface FileChange {
  path: string;
  content: string;
  executable?: boolean;
}

export type ChangeState = "created" | "updated" | "unchanged";

/** What a setup writes and what the person still has to do by hand, if anything. */
export interface SetupPlan {
  target: string;
  changes: FileChange[];
  notes: string[];
}

/** A file of the repository, or null when it is not there yet. */
export const readRepoFile = (root: string, path: string): string | null => (existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : null);

/** Writes each change that differs from the file on disk, and says what happened to each. */
export function applyChanges(root: string, changes: FileChange[]): { path: string; state: ChangeState }[] {
  return changes.map((change) => {
    const file = join(root, change.path);
    const before = readRepoFile(root, change.path);
    if (before === change.content) return { path: change.path, state: "unchanged" };
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, change.content);
    if (change.executable) chmodSync(file, 0o755);
    return { path: change.path, state: before === null ? "created" : "updated" };
  });
}
