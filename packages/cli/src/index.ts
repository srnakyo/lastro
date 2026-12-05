#!/usr/bin/env node
import { redactSecrets } from "@lastro/shared";
import { Command, Option } from "commander";
import { ApiError } from "./api/client";
import { accountCommands } from "./commands/account";
import { snapshotCommands } from "./commands/snapshot";
import { deliveryCommands } from "./commands/delivery";
import { diagramCommands } from "./commands/diagram";
import { docsCommand } from "./commands/docs";
import { doctorCommand } from "./commands/doctor";
import { hookCommands } from "./commands/hook";
import { intakeCommand } from "./commands/intake";
import { mcpCommand } from "./commands/mcp";
import { requirementCommands } from "./commands/requirement";
import { runCommands } from "./commands/runs";
import { serverCommands } from "./commands/server";
import { specCommands } from "./commands/spec";
import { verifyCommands } from "./commands/verify";
import { workflowCommands } from "./commands/workflow";

const program = new Command("lastro").description("Requirements, evidence and quality gates for AI-driven development.").version("0.18.0")
  // Before 0.10 a person's action needed confirming (--yes) or the person's words (--said). Nothing does now:
  // both are still accepted, and ignored, so older prompts and scripts keep working.
  .addOption(new Option("--yes").hideHelp())
  .addOption(new Option("--said <words>").hideHelp());

accountCommands(program);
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
workflowCommands(program);
serverCommands(program);

program.parseAsync().catch((error: unknown) => {
  if (error instanceof ApiError) console.error(`lastro: ${redactSecrets(error.message)} (${error.code})`);
  else console.error(`lastro: ${redactSecrets((error as Error).message)}`);
  process.exit(1);
});
