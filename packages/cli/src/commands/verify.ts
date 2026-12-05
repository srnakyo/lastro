import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { findRoot, linkedProject } from "../config/project";
import { HookState } from "../hooks/state";
import { out, signature } from "../output";
import { offlineGate } from "./gate-ci";
import { pushesToMerge } from "./pre-push";
import { failedTests, retryAlone } from "./verify-report";
import { runGate, runVerify, triggerFromEnv, type GateState, type VerifyOutcome } from "./verify-run";

function printGate(code: string, gate: GateState) {
  console.log(`${gate.pass ? "✓" : "✗"} ${code}${gate.status ? ` (${gate.status})` : ""}`);
  for (const item of gate.agentCanFix) console.log(`    fix: ${item}`);
  for (const item of gate.askDev ?? []) console.log(`    ask the dev: ${item}`);
  for (const item of gate.advice ?? []) console.log(`    suggestion (holds nothing): ${item}`);
}

/** What the run left out to stay fast, and the test commands that still run more than they should. */
function printSpeedNotes(outcome: VerifyOutcome) {
  const block = outcome.block;
  if (block?.codes.length) console.log(`= what changed since it last ran: ${block.codes.length} requirement${block.codes.length === 1 ? "" : "s"} (${block.codes.slice(0, 8).join(", ")}${block.codes.length > 8 ? ", …" : ""})`);
  if (block?.shared.length) console.log(`= most of them through shared files: ${block.shared.map((s) => `${s.file} (${s.requirements})`).join(", ")}`);
  if (outcome.unchanged.length) console.log(`= not run again, unchanged since they last passed: ${outcome.unchanged.join(", ")} (--force runs them)`);
  if (outcome.leftOut.length) console.log(`= ${outcome.leftOut.length} slow test${outcome.leftOut.length === 1 ? "" : "s"} left out, their last pass stands (--slow runs them): ${outcome.leftOut.slice(0, 5).map((t) => `${t.ref} ${t.seconds} s`).join("; ")}${outcome.leftOut.length > 5 ? "; …" : ""}`);
  for (const w of outcome.warnings) console.log(`! ${w}`);
}

/** A verify for a person: each stage, the failed tests, each gate, what was left out to stay fast, and the run. */
function printVerify(outcome: VerifyOutcome, review: boolean) {
  for (const s of outcome.report.stages) console.log(`  ${s.status === "passed" ? "✓" : "✗"} ${s.requirement} ${s.stage}${s.condition ? ` · ${s.condition}` : ""} (${s.durationMs} ms)`);
  for (const line of failedTests(outcome.report)) console.log(line);
  for (const [c, gate] of Object.entries(outcome.gates)) printGate(c, gate);
  printSpeedNotes(outcome);
  if (outcome.offline) console.log("! the server is down: this run is kept in .lastro/.out/outbox and sent when it answers (lastro sync sends it now)");
  if (outcome.reopened?.length) console.log(`! a test of ${outcome.reopened.join(", ")} failed in this run: back to building, verify them again (lastro verify ${outcome.reopened.join(" ")})`);
  console.log(outcome.runId ? `${review ? "review " : ""}run ${outcome.runId}: ${outcome.status}` : outcome.block?.codes.length === 0 ? "nothing changed since the last verify: every requirement stands on its last run" : "nothing ran: every requirement asked is unchanged since it last passed");
}

/** A verify for a script or an agent (--json): the run, each stage and gate, and what is still red after the retries. */
function verifyResult(outcome: VerifyOutcome, alone: { code: string; passesAlone: boolean }[], red: string[]) {
  return {
    pass: red.length === 0,
    runId: outcome.runId,
    status: outcome.status,
    stages: outcome.report.stages.map((s) => ({ requirement: s.requirement, stage: s.stage, condition: s.condition ?? null, status: s.status, durationMs: s.durationMs })),
    failedTests: failedTests(outcome.report).map((line) => line.trim()),
    gates: outcome.gates,
    red,
    retriedAlone: alone,
    reopened: outcome.reopened ?? [],
    unchanged: outcome.unchanged,
    leftOut: outcome.leftOut,
    warnings: outcome.warnings,
    changed: outcome.block ?? null,
    offline: !!outcome.offline,
  };
}

function gateMarkdown(result: { pass: boolean; requirements: Record<string, GateState> }): string {
  const rows = Object.entries(result.requirements).map(([code, g]) => `| ${g.pass ? "✅" : "❌"} | \`${code}\` | ${g.status ?? ""} | ${[...g.agentCanFix, ...(g.askDev ?? [])].join("<br>") || "—"} |`);
  return [`### Lastro gate: ${result.pass ? "green" : "red"}`, "", rows.length ? "| | Requirement | Status | Missing |\n|---|---|---|---|" : "Nothing in building or verified.", ...rows].join("\n");
}

export function verifyCommands(program: Command) {
  program
    .command("verify")
    .description("prove what changed: with no code, every requirement whose code or tests changed since it last ran, in one run; or the requirements named")
    .argument("[codes...]", "requirements to verify together (none: what changed); each stage runs once for all of them")
    .option("--all", "every active requirement, changed or not (before a delivery)")
    .option("--no-retry", "do not verify again, one at a time, what failed in a batch")
    .option("--slow", "run the slow tests too (tests.slow_seconds); CI always does")
    .option("--force", "run requirements again even when nothing they are bound to changed since they last passed")
    .option("--coverage", "measure coverage (tests.strict and CI always do)")
    .option("--review", "a review run, before a merge: each command's review form (the whole project), review-only commands, slow tests, coverage; of a delivery (DLV-…) or every active requirement")
    .action(async (codes: string[], o: { retry: boolean; slow?: boolean; force?: boolean; coverage?: boolean; all?: boolean; review?: boolean }) => {
      const code = codes.length ? codes : undefined;
      const root = findRoot();
      signature(code ? `verify ${codes.join(" ")}` : "verify");
      // The Stop hook lets the agent wait for it instead of repeating a gate that is about to change.
      const state = new HookState(root);
      state.markVerifyRunning(true);
      const client = new LastroClient();
      const project = linkedProject(root);
      const outcome = await runVerify(client, root, project, code, triggerFromEnv(), { slow: o.slow, force: o.force, coverage: o.coverage, all: o.all, review: o.review }).finally(() => state.markVerifyRunning(false));
      out.text(() => printVerify(outcome, !!o.review));
      let alone: { code: string; passesAlone: boolean }[] = [];
      if (o.retry) {
        state.markVerifyRunning(true);
        alone = await retryAlone(client, root, project, outcome, triggerFromEnv()).finally(() => state.markVerifyRunning(false));
      }
      const still = o.retry ? await runGate(client, root, project).catch(() => null) : null;
      const red = Object.entries(outcome.gates).filter(([c, g]) => !g.pass && (still?.requirements[c]?.pass ?? false) === false).map(([c]) => c);
      out.data(verifyResult(outcome, alone, red));
      if (red.length) process.exitCode = 1;
    });

  program
    .command("gate")
    .description("fail when anything in building is not verified or verified evidence went stale (for CI and hooks)")
    .option("--markdown", "print a Markdown summary (for a CI job summary or a PR comment)")
    .option("--ci", "no server: read the locked criteria from .lastro/ and run the stages here")
    .option("--pre-push", "the git pre-push hook: reads the pushed refs on stdin; red blocks only a push to a merge branch")
    .option("--warn", "say what is red, but do not fail")
    .action(async (o: { markdown?: boolean; ci?: boolean; prePush?: boolean; warn?: boolean }) => {
      const root = findRoot();
      const offline = o.ci ? await offlineGate(root, "ci") : null;
      const client = offline ? null : new LastroClient();
      const result = offline ?? (await runGate(client as LastroClient, root, linkedProject(root)));
      const warnOnly = o.warn || (o.prePush && !(await pushesToMerge(client, root)));
      if (offline?.manual.length) console.error(`manual stages are signed on the server and not checked offline: ${offline.manual.join(", ")}`);
      if (out.isJson) out.data(result);
      else if (o.markdown) console.log(gateMarkdown(result));
      else {
        signature("gate");
        for (const [code, gate] of Object.entries(result.requirements)) printGate(code, gate);
        console.log(result.pass ? "gate: green" : warnOnly ? "gate: red (not a merge branch: the push goes on; it is held on a merge)" : "gate: red");
      }
      if (!result.pass && !warnOnly) process.exitCode = 1;
    });

}
