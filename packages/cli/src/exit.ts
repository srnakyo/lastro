import { CommanderError } from "commander";
import { redactSecrets } from "@lastro/shared";
import { ApiError, OfflineError } from "./api/client";
import { NotSetUpError } from "./config/not-set-up";
import { out } from "./output";

/** How `lastro` ends, the same for every command: a script or an agent reads what happened from the code. */
export const EXIT_CODES = [
  { code: 0, name: "OK", meaning: "done: the command did what it says, and a verify or a gate passed" },
  { code: 1, name: "FAILED", meaning: "the answer is no or the work failed: a red verify or gate, problems doctor found, an approval refused, tests that pass on the old code" },
  { code: 2, name: "USAGE", meaning: "the command was used wrong: an unknown command or option, a missing argument" },
  { code: 3, name: "REFUSED", meaning: "the server refused the request or failed; the error's code says why (NOT_FOUND, CONFLICT, VALIDATION, FORBIDDEN...)" },
  { code: 4, name: "OFFLINE", meaning: "the server did not answer: it is down or unreachable" },
  { code: 5, name: "NOT_SET_UP", meaning: "not set up here: not logged in (lastro login), no .lastro/ (lastro init) or not linked (lastro link)" },
] as const;

type ExitName = (typeof EXIT_CODES)[number]["name"];
const codeOf = (name: ExitName) => EXIT_CODES.find((e) => e.name === name)?.code ?? 1;

/** The exit code an error ends the CLI with. */
export function exitCodeOf(error: unknown): number {
  if (error instanceof CommanderError) return error.exitCode === 0 ? 0 : codeOf("USAGE");
  if (error instanceof OfflineError) return codeOf("OFFLINE");
  if (error instanceof ApiError) return codeOf("REFUSED");
  if (error instanceof NotSetUpError) return codeOf("NOT_SET_UP");
  return codeOf("FAILED");
}

/** Says what went wrong: a line on stderr, or with --json the error as JSON on stdout. Commander already said its own. */
export function reportError(error: unknown) {
  if (error instanceof CommanderError) return;
  const message = redactSecrets((error as Error).message);
  const exit = exitCodeOf(error);
  const code = error instanceof ApiError ? error.code : (EXIT_CODES.find((e) => e.code === exit)?.name ?? "FAILED");
  if (out.isJson) return out.data({ error: { message, code, exit, ...(error instanceof ApiError && error.details ? { details: error.details } : {}) } });
  console.error(`lastro: ${message}${error instanceof ApiError ? ` (${error.code})` : ""}`);
}

/** The exit codes as the help prints them. */
export const exitCodesHelp = () => `\nExit codes:\n${EXIT_CODES.map((e) => `  ${e.code}  ${e.meaning}`).join("\n")}\n`;
