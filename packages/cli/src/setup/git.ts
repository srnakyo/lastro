import { existsSync } from "node:fs";
import { join } from "node:path";
import { readRepoFile, type SetupPlan } from "./changes";

export const PRE_PUSH = `#!/bin/sh
# Installed by lastro setup git: a push to a merge branch (gate.merge_branches) is refused while the
# Lastro gate is red; a push to any other branch only says what is red.
exec lastro gate --pre-push
`;

/** Git: the pre-push hook that runs the gate. A pre-push hook that is not Lastro's is left alone. */
export function gitSetup(root: string): SetupPlan {
  if (!existsSync(join(root, ".git"))) throw new Error("not a git repository");
  const current = readRepoFile(root, ".git/hooks/pre-push");
  if (current !== null && !current.includes("lastro")) throw new Error(".git/hooks/pre-push exists and is not Lastro's: add `lastro gate --pre-push` to it yourself");
  return { target: "git", changes: [{ path: ".git/hooks/pre-push", content: PRE_PUSH, executable: true }], notes: [] };
}
