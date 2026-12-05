import { readFileSync } from "node:fs";
import { projectConfigSchema } from "@lastro/shared";
import type { LastroClient } from "../api/client";
import { linkedProject } from "../config/project";

/** The branches the refs git hands the pre-push hook on stdin push to ("<local ref> <sha> <remote ref> <sha>"). */
export function pushedBranches(stdin: string): string[] {
  return stdin
    .split("\n")
    .map((line) => line.trim().split(/\s+/)[2] ?? "")
    .filter((ref) => ref.startsWith("refs/heads/"))
    .map((ref) => ref.slice("refs/heads/".length));
}

/** What git gives the pre-push hook on stdin, or null when nothing can be read (run by hand). */
function refsOnStdin(): string | null {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return null;
  }
}

/** Whether a push is to a merge branch (gate.merge_branches), where a red gate holds it. */
export async function pushesToMerge(client: LastroClient | null, root: string): Promise<boolean> {
  const stdin = refsOnStdin();
  // No refs on stdin (run by hand): treat it as a merge, the strict way.
  if (stdin === null) return true;
  const plan = client ? await client.get<{ config: unknown }>(`/projects/${linkedProject(root)}/verify-plan`) : null;
  const merge = projectConfigSchema.parse(plan?.config ?? { project: linkedProject(root) }).gate.merge_branches;
  const branches = pushedBranches(stdin);
  return branches.length === 0 || branches.some((b) => merge.includes(b));
}
