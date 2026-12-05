import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { GUIDANCE, GUIDANCE_END, GUIDANCE_START, placeGuidance, pluginRef, skillMarkdown, WORKFLOW_NAMES, WORKFLOWS } from "@lastro/shared";

import { PLUGIN_HOOKS } from "../../packages/cli/src/setup/agents/claude";

const skills = fileURLToPath(new URL("../../packages/adapters/claude-code/skills/", import.meta.url));

describe("the workflows every agent gets (REQ-AGNT5)", () => {
  it("are the Claude Code plugin's skills, word for word, and nothing else is there", () => {
    expect(WORKFLOWS.map((w) => w.name)).toEqual([...WORKFLOW_NAMES]);
    expect(readdirSync(skills).sort()).toEqual([...WORKFLOW_NAMES].sort());
    for (const workflow of WORKFLOWS) expect(readFileSync(`${skills}${workflow.name}/SKILL.md`, "utf8")).toBe(skillMarkdown(workflow, pluginRef));
  });

  it("give the plugin the same hooks lastro setup claude writes", () => {
    expect(JSON.parse(readFileSync(`${skills}../hooks/hooks.json`, "utf8"))).toEqual(PLUGIN_HOOKS);
  });

  it("name another workflow the way the agent calls it", () => {
    const start = WORKFLOWS.find((w) => w.name === "start");
    expect(start?.body(pluginRef)).toContain("/lastro:intake");
    expect(start?.body((name) => `/lastro-${name}`)).toContain("/lastro-intake");
    expect(start?.body((name) => `/lastro-${name}`)).not.toContain("/lastro:");
  });
});

describe("Lastro's section in an agent's instructions file (REQ-AGNT5)", () => {
  it("is added at the end, replaced in place on the next run, and leaves the rest as the person wrote it", () => {
    const mine = "# My project\n\nUse pnpm.\n";
    const once = placeGuidance(mine);
    expect(once.startsWith(mine.trimEnd())).toBe(true);
    expect(once).toContain(`${GUIDANCE_START}\n## Lastro\n\n${GUIDANCE}\n${GUIDANCE_END}`);
    expect(placeGuidance(once)).toBe(once);
    const edited = once.replace("Use pnpm.", "Use pnpm. Never npm.").replace(GUIDANCE, "an old text");
    const again = placeGuidance(edited);
    expect(again).toContain("Use pnpm. Never npm.");
    expect(again).toContain(GUIDANCE);
    expect(again).not.toContain("an old text");
    expect(again.split(GUIDANCE_START)).toHaveLength(2);
    expect(placeGuidance("")).toBe(`${GUIDANCE_START}\n## Lastro\n\n${GUIDANCE}\n${GUIDANCE_END}\n`);
  });
});
