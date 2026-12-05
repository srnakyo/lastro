import type { RunReport } from "@lastro/runner";
import type { LastroClient } from "../api/client";
import { runVerify, type VerifyOutcome } from "./verify-run";
import { out } from "../output";

/** A batch failure is retried alone up to this many requirements; past that, the output says how. */
const RETRY_UP_TO = 5;

/** The failing tests of a run with the first line of their message, once each, so the reason is on screen. */
export function failedTests(report: RunReport, max = 20): string[] {
  const seen = new Map<string, string>();
  for (const s of report.stages) for (const r of s.results) if ((r.status === "failed" || r.status === "error") && !seen.has(r.ref)) seen.set(r.ref, (r.message ?? "").split("\n").find((l) => l.trim()) ?? "");
  const lines = [...seen].slice(0, max).map(([ref, message]) => `  ✗ ${ref}${message ? `\n      ${message.trim().slice(0, 240)}` : ""}`);
  return seen.size > max ? [...lines, `  … and ${seen.size - max} more (lastro run latest)`] : lines;
}

/**
 * Tests that share data (a dev database, a folder) can fail when a batch runs them together, and pass alone. The
 * requirements a batch left red are verified again one at a time, so the agent does not chase a failure that
 * only came from running together; one that passes alone is said to interfere.
 */
export async function retryAlone(client: LastroClient, root: string, project: string, first: VerifyOutcome, trigger: RunReport["trigger"]): Promise<{ code: string; passesAlone: boolean }[]> {
  const verified = new Set(first.report.stages.map((s) => s.requirement));
  const red = Object.entries(first.gates).filter(([, g]) => !g.pass).map(([code]) => code);
  if (verified.size < 2 || red.length === 0) return [];
  if (red.length > RETRY_UP_TO) return void out.say(`${red.length} requirements failed in the batch: if their tests share data, verify them alone (lastro verify ${red[0]}, …)`), [];
  out.say(`\nverifying again, one at a time, what failed in the batch: ${red.join(", ")}`);
  const results: { code: string; passesAlone: boolean }[] = [];
  for (const code of red) {
    const alone = await runVerify(client, root, project, code, trigger);
    const pass = alone.gates[code]?.pass ?? false;
    results.push({ code, passesAlone: pass });
    out.say(pass ? `✓ ${code} passes alone: its tests interfere with others in the batch (shared data); it counts as verified` : `✗ ${code} fails alone too: a real failure`);
    if (!pass) for (const line of failedTests(alone.report, 8)) out.say(line);
  }
  return results;
}
