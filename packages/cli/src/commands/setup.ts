import type { Command } from "commander";
import { tryRoot } from "../config/project";
import { applyChanges } from "../setup/changes";
import { SETUP_TARGETS } from "../setup/targets";
import { out } from "../output";

/**
 * lastro setup <target>: connects an agent (its instructions, the MCP server, its hooks and commands) or the
 * blocking outside it (git, GitHub) to this repository. Running it again updates Lastro's part and nothing else.
 */
export function setupCommand(program: Command) {
  program
    .command("setup")
    .description("connect an agent (claude, codex, gemini, cursor) or git and GitHub to Lastro in this repository")
    .addArgument(program.createArgument("<target>", "what to set up").choices(Object.keys(SETUP_TARGETS)))
    .option("--without-plugin", "claude: write the hooks in .claude/settings.json and the server in .mcp.json instead of using the plugin")
    .action((target: string, options: { withoutPlugin?: boolean }) => {
      // Before lastro init too: an agent set up first finds the folder unlinked and offers to start.
      const root = tryRoot() ?? process.cwd();
      const plan = SETUP_TARGETS[target]?.(root, { plugin: !options.withoutPlugin });
      if (!plan) throw new Error(`unknown target ${target}`);
      const files = applyChanges(root, plan.changes);
      out.result({ target: plan.target, files, notes: plan.notes }, () => {
        for (const file of files) console.log(`${file.state.padEnd(9)} ${file.path}`);
        for (const note of plan.notes) console.log(`\n${note}`);
      });
    });
}
