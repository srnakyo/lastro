import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { findRoot, linkedProject } from "../config/project";
import { out, table } from "../output";

const project = () => linkedProject(findRoot());

interface RunItem {
  id: string;
  startedAt: string;
  commit: string | null;
  status: string;
  requirements: string[];
  tests: { passed: number; failed: number; skipped: number };
}

interface RunDetail {
  id: string;
  startedAt: string;
  commit: string | null;
  status: string;
  stages: { stage: string; condition: string | null; status: string; requirement: { code: string } | null; results: { status: string; message: string | null; test: { ref: string } }[] }[];
}

/** The failing tests of a run, once each, with their message. A test's name carries its requirement and criterion. */
function failures(run: RunDetail, all: boolean) {
  const out = new Map<string, { status: string; message: string }>();
  for (const s of run.stages) {
    for (const r of s.results) {
      if (!all && r.status !== "failed" && r.status !== "error") continue;
      if (!out.has(r.test.ref)) out.set(r.test.ref, { status: r.status, message: r.message ?? "" });
    }
  }
  return out;
}

/** `lastro runs` and `lastro run`: what ran, and which tests failed with their message. */
export function runCommands(program: Command) {
  program
    .command("runs")
    .description("the latest runs of the project: when, the commit, the status, how many tests failed")
    .option("--limit <n>", "how many", "10")
    .action(async (o: { limit: string }) => {
      const runs = await new LastroClient().get<RunItem[]>(`/projects/${project()}/runs`);
      const latest = runs.slice(0, Number(o.limit) || 10);
      out.result(latest, () => table(latest.map((r) => [r.id.slice(0, 8), r.startedAt.slice(0, 16).replace("T", " "), r.commit ?? "—", r.status, `${r.requirements.length} req`, `${r.tests.failed} failed`])));
    });
  program
    .command("run")
    .description("one run: its stages and the tests that failed, with their message (latest for the last run)")
    .argument("<id>", "a run id, its first characters, or latest")
    .option("--all", "every test, not only the failing ones")
    .action(async (id: string, o: { all?: boolean }) => {
      const client = new LastroClient();
      const runs = await client.get<RunItem[]>(`/projects/${project()}/runs`);
      const found = id === "latest" ? runs[0] : runs.find((r) => r.id.startsWith(id));
      if (!found) throw new Error(`no run ${id} among the latest ${runs.length}: lastro runs lists them`);
      const run = await client.get<RunDetail>(`/projects/${project()}/runs/${found.id}`);
      const tests = failures(run, !!o.all);
      out.result({ ...run, tests: [...tests].map(([ref, t]) => ({ ref, ...t })) }, () => printRun(run, tests, !!o.all));
    });
}

/** One run for a person: its stages that did not pass, then its failing tests (every test with --all). */
function printRun(run: RunDetail, tests: ReturnType<typeof failures>, all: boolean) {
  console.log(`run ${run.id} · ${run.startedAt.slice(0, 16).replace("T", " ")} · ${run.commit ?? "no commit"} · ${run.status}`);
  for (const s of run.stages.filter((x) => x.status !== "passed")) console.log(`  ✗ ${s.requirement?.code ?? "—"} ${s.stage}${s.condition ? ` · ${s.condition}` : ""} ${s.status}`);
  if (tests.size === 0) return console.log(all ? "no test results in this run" : "no test failed in this run");
  for (const [ref, t] of tests) console.log(`  ${t.status === "passed" ? "✓" : t.status === "skipped" ? "-" : "✗"} ${ref}${t.message ? `\n      ${t.message.split("\n").find((l) => l.trim())?.trim().slice(0, 240) ?? ""}` : ""}`);
}
