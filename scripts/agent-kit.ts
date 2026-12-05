/**
 * Writes the Claude Code plugin's skills from the shared workflows (packages/shared/src/agent-kit) and its hooks
 * from the ones lastro setup writes: bun scripts/agent-kit.ts. A test fails while the plugin differs from them.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pluginRef, skillMarkdown, WORKFLOWS } from "@lastro/shared";
import { PLUGIN_HOOKS } from "../packages/cli/src/setup/agents/claude";

const plugin = fileURLToPath(new URL("../packages/adapters/claude-code/", import.meta.url));
const skills = `${plugin}skills/`;
for (const workflow of WORKFLOWS) {
  mkdirSync(`${skills}${workflow.name}`, { recursive: true });
  writeFileSync(`${skills}${workflow.name}/SKILL.md`, skillMarkdown(workflow, pluginRef));
  console.log(`skills/${workflow.name}/SKILL.md`);
}
writeFileSync(`${plugin}hooks/hooks.json`, `${JSON.stringify(PLUGIN_HOOKS, null, 2)}\n`);
console.log("hooks/hooks.json");
