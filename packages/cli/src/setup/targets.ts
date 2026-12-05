import { claudeSetup } from "./agents/claude";
import { codexSetup } from "./agents/codex";
import { cursorSetup } from "./agents/cursor";
import { geminiSetup } from "./agents/gemini";
import type { SetupPlan } from "./changes";
import { githubSetup } from "./github";
import { gitSetup } from "./git";

export interface SetupOptions {
  /** Claude Code: through the plugin (default) or with the hooks and the server written in the project. */
  plugin: boolean;
}

/** What `lastro setup <target>` sets up: the agents, then the blocking outside them (git, GitHub). */
export const SETUP_TARGETS: Record<string, (root: string, options: SetupOptions) => SetupPlan> = {
  claude: (root, options) => claudeSetup(root, options),
  codex: (root) => codexSetup(root),
  gemini: (root) => geminiSetup(root),
  cursor: (root) => cursorSetup(root),
  git: (root) => gitSetup(root),
  github: () => githubSetup(),
};
