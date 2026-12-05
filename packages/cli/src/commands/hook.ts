import { Option, type Command } from "commander";
import { LastroClient } from "../api/client";
import { findRoot, linkedProject } from "../config/project";
import { DIALECT_NAMES } from "../hooks/dialects";
import { HOOK_EVENTS, runHook } from "../hooks/run";
import { HookState } from "../hooks/state";
import { applyChanges } from "../setup/changes";
import { gitSetup } from "../setup/git";
import { runGate } from "./verify-run";
import { out } from "../output";

/** The hook's JSON, as the agent pipes it; nothing in a terminal. */
async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return "";
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

export function hookCommands(program: Command) {
  program
    .command("hook")
    .description(`run an agent's hook (${HOOK_EVENTS.join(", ")}); reads the hook JSON on stdin. lastro setup writes them`)
    .argument("<event>")
    .addOption(new Option("--agent <agent>", "the agent that runs it, for its input and answers").choices(DIALECT_NAMES).default("claude"))
    .action(async (name: string, options: { agent: string }) => runHook(name, options.agent, await readStdin()));

  program
    .command("pause")
    .description("record why the agent stops without finishing, so the stop hook lets it stop")
    .argument("<reason>")
    .action((reason: string) => {
      new HookState(findRoot()).pause(reason);
      out.result({ paused: true, reason }, () => console.log("paused"));
    });

  program
    .command("install-hooks")
    .description("install the git pre-push hook that runs lastro gate (the same as lastro setup git)")
    .action(() => {
      const files = applyChanges(findRoot(), gitSetup(findRoot()).changes);
      out.result({ files }, () => console.log("installed .git/hooks/pre-push"));
    });

  program
    .command("status")
    .description("one line per requirement in building: green or what is missing")
    .action(async () => {
      const root = findRoot();
      const result = await runGate(new LastroClient(), root, linkedProject(root));
      out.result(result, () => {
        for (const [code, g] of Object.entries(result.requirements)) console.log(`${g.pass ? "✓" : "✗"} ${code} ${g.status ?? ""} ${[...g.agentCanFix, ...(g.askDev ?? [])].join("; ")}`.trimEnd());
      });
    });
}
