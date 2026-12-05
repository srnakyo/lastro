import { LASTRO_VERSION } from "@lastro/shared";
import { Command, Option } from "commander";
import { accountCommands } from "./commands/account";
import { deliveryCommands } from "./commands/delivery";
import { diagramCommands } from "./commands/diagram";
import { docsCommand } from "./commands/docs";
import { doctorCommand } from "./commands/doctor";
import { hookCommands } from "./commands/hook";
import { initCommand } from "./commands/init";
import { intakeCommand } from "./commands/intake";
import { mcpCommand } from "./commands/mcp";
import { requirementCommands } from "./commands/requirement";
import { runCommands } from "./commands/runs";
import { serverCommands } from "./commands/server";
import { setupCommand } from "./commands/setup";
import { snapshotCommands } from "./commands/snapshot";
import { specCommands } from "./commands/spec";
import { verifyCommands } from "./commands/verify";
import { workflowCommands } from "./commands/workflow";
import { exitCodesHelp } from "./exit";
import { out } from "./output";

/** Every lastro command, ready to parse; the CLI reference in docs/ is written from it too. */
export function buildProgram(): Command {
  const program = new Command("lastro").description("Requirements, evidence and quality gates for AI-driven development.").version(LASTRO_VERSION)
    .option("--json", "answer with one JSON value on stdout, for scripts and agents; an error is {\"error\": {message, code, exit}}")
    // Before 0.10 a person's action needed confirming (--yes) or the person's words (--said). Nothing does now:
    // both are still accepted, and ignored, so older prompts and scripts keep working.
    .addOption(new Option("--yes").hideHelp())
    .addOption(new Option("--said <words>").hideHelp())
    // Commander's own errors (an unknown option, a missing argument) end with the usage exit code, not its 1.
    .exitOverride()
    .addHelpText("after", exitCodesHelp());
  program.hook("preAction", () => out.useJson(!!program.opts().json));

  accountCommands(program);
  initCommand(program);
  snapshotCommands(program);
  specCommands(program);
  requirementCommands(program);
  deliveryCommands(program);
  verifyCommands(program);
  runCommands(program);
  mcpCommand(program);
  intakeCommand(program);
  docsCommand(program);
  diagramCommands(program);
  doctorCommand(program);
  hookCommands(program);
  setupCommand(program);
  workflowCommands(program);
  serverCommands(program);
  return program;
}
