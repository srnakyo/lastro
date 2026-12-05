import { posix } from "node:path";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { globToRegExp, testFile, testLevel, type ProjectConfig } from "@lastro/shared";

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

/** Test files that name a requirement in their tests but are not linked yet, and the patterns that pick those tests. */
export interface Discovered {
  files: string[];
  patterns: string[];
}

/**
 * The linked tests a command runs: those at its level (when it names one) and under its folder (when it runs
 * in one), with paths relative to that folder; plus the test files named after the requirements, not linked yet.
 */
export function selectionFor(command: Command, levels: Record<string, string[]>, tests: string[], discovered: Discovered = { files: [], patterns: [] }) {
  const dir = command.dir ? `${command.dir.replace(/\/+$/, "")}/` : "";
  const picked = pickTests(command, levels, tests);
  const unlinked = discovered.files.filter((f) => (!command.level || testLevel(f, levels) === command.level) && f.startsWith(dir));
  const files = [...new Set([...picked.map((ref) => testFile(ref)), ...unlinked].map((f) => f.slice(dir.length)))].sort();
  const dirs = [...new Set(files.map((f) => `./${posix.dirname(f)}`.replace(/\/\.$/, "")))].sort();
  const names = [...new Set(picked.map((ref) => ref.split("::").slice(1).join("::")).filter(Boolean))].sort();
  return { files, dirs, names, patterns: unlinked.length ? discovered.patterns : [] };
}

/** The command with {files}, {dirs}, {names} and {touched} filled in. */
export function fillCommand(run: string, selection: { files: string[]; dirs: string[]; names: string[]; patterns?: string[]; touched?: string[] }) {
  return run
    .replaceAll("{files}", selection.files.map(quote).join(" "))
    .replaceAll("{dirs}", selection.dirs.map(quote).join(" "))
    .replaceAll("{names}", [...selection.names.map(regex), ...(selection.patterns ?? [])].join("|"))
    .replaceAll("{touched}", (selection.touched ?? []).map(quote).join(" "));
}

/** Whether a command runs on the files the requirements touch. */
export const usesTouched = (command: Command) => command.run.includes("{touched}");

/**
 * The touched files a command runs on: under its folder (relative to it), kept by its `match` globs, and still
 * on disk (a deleted file is not linted).
 */
export function touchedFor(cwd: string, command: Command, files: string[]): string[] {
  const dir = command.dir ? `${command.dir.replace(/\/+$/, "")}/` : "";
  const keep = (command.match ?? []).map(globToRegExp);
  return [...new Set(files)]
    .filter((f) => f.startsWith(dir) && (keep.length === 0 || keep.some((re) => re.test(f))) && existsSync(join(cwd, f)))
    .map((f) => f.slice(dir.length))
    .sort();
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
