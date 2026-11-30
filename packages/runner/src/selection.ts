import { posix } from "node:path";
import { testFile, testLevel, type ProjectConfig } from "@lastro/shared";

type Command = ProjectConfig["commands"][string];

const PLACEHOLDER = /\{(files|dirs|names)\}/;

/** Whether a command names the tests to run, so a verify runs only the requirement's. */
export const selects = (command: Command) => PLACEHOLDER.test(command.run);

const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
const regex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, ".");

/** Of these tests, the ones a command runs: at its level (when it names one) and under its folder (when it runs in one). */
export function pickTests(command: Command, levels: Record<string, string[]>, tests: string[]) {
  const dir = command.dir ? `${command.dir.replace(/\/+$/, "")}/` : "";
  return [...new Set(tests)].filter((ref) => (!command.level || testLevel(ref, levels) === command.level) && testFile(ref).startsWith(dir));
}

/**
 * The linked tests a command runs: those at its level (when it names one) and under its folder (when it runs
 * in one), with paths relative to that folder.
 */
export function selectionFor(command: Command, levels: Record<string, string[]>, tests: string[]) {
  const dir = command.dir ? `${command.dir.replace(/\/+$/, "")}/` : "";
  const picked = pickTests(command, levels, tests);
  const files = [...new Set(picked.map((ref) => testFile(ref).slice(dir.length)))].sort();
  const dirs = [...new Set(files.map((f) => `./${posix.dirname(f)}`.replace(/\/\.$/, "")))].sort();
  const names = [...new Set(picked.map((ref) => ref.split("::").slice(1).join("::")).filter(Boolean))].sort();
  return { files, dirs, names };
}

/** The command with {files}, {dirs} and {names} filled in. */
export function fillCommand(run: string, selection: { files: string[]; dirs: string[]; names: string[] }) {
  return run
    .replaceAll("{files}", selection.files.map(quote).join(" "))
    .replaceAll("{dirs}", selection.dirs.map(quote).join(" "))
    .replaceAll("{names}", selection.names.map(regex).join("|"));
}

/**
 * Test commands that run more than the requirement's tests on every verify: one that names no test runs the
 * whole suite; one that names only folders runs every test in them. A command with a test report is a test command.
 */
export function selectionWarnings(config: ProjectConfig, names: string[]): string[] {
  const out: string[] = [];
  for (const name of [...new Set(names)].sort()) {
    const command = config.commands[name];
    if (!command?.report?.junit) continue;
    if (!selects(command)) out.push(`commands.${name} runs every test of the project on each verify: give its run {files} or {names} (and {dirs}) so it runs only the requirement's tests`);
    else if (!/\{(files|names)\}/.test(command.run)) out.push(`commands.${name} names folders ({dirs}) but not tests: every test in them runs; add {names} (go test -run '^({names})$') or {files}`);
  }
  return out;
}
