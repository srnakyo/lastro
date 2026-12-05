import { projectConfigSchema, suggestTests } from "@lastro/shared";
import { readFileSync } from "node:fs";
import type { Command } from "commander";
import { parse } from "yaml";
import { LastroClient } from "../api/client";
import { findRoot, linkedProject } from "../config/project";
import { HookState } from "../hooks/state";
import { out } from "../output";

const project = () => linkedProject(findRoot());

interface Requirement {
  code: string;
  status: string;
  type: string;
  criteria: { code: string; does: string | null; shows: string | null; checks: string | null; tests: { testRef: string }[] }[];
}

/** The tests a requirement still misses, one per criterion, named so the next verify links them. */
async function missingTests(client: LastroClient, r: Requirement): Promise<string[]> {
  const config = projectConfigSchema.parse((await client.get<{ config: unknown }>(`/projects/${project()}`)).config);
  return suggestTests({ code: r.code, type: r.type, criteria: r.criteria.map((c) => ({ ...c, tests: c.tests.map((t) => t.testRef) })) }, config);
}

const missingText = (lines: string[]) => (lines.length ? `\ntests still missing, one per criterion (a test named this way is linked by the next verify):\n${lines.map((s) => `  ${s}`).join("\n")}` : "");

/** Reads a requirement patch (JSON or YAML) from a file, or from stdin with "-". */
function readPatch(file: string): unknown {
  return parse(readFileSync(file === "-" ? 0 : file, "utf8"));
}

/** `lastro req work`, `update` and `elsewhere`: say what you work on, see the tests it misses, change it, note a check for outside dev. */
export function workCommands(req: Command) {
  req
    .command("work")
    .description("say which requirement you are working on: the files you change count for it; it suggests the tests still missing")
    .argument("<code>")
    .action(async (code: string) => {
      const client = new LastroClient();
      const r = await client.get<Requirement>(`/projects/${project()}/requirements/${code}`);
      if (!["specified", "approved", "building", "reopened"].includes(r.status)) throw new Error(`${code} is ${r.status}: start it with lastro req start ${code}`);
      new HookState(findRoot()).setCurrent(code);
      const missing = await missingTests(client, r);
      const testsFirst = r.status === "specified" || r.status === "approved";
      out.result({ code, status: r.status, missingTests: missing }, () =>
        console.log(testsFirst ? `working on ${code} (${r.status}): write its tests first; \`lastro verify ${code}\` records their red, approves and starts it${missingText(missing)}` : `working on ${code}: the files you change now count for it${missingText(missing)}`));
    });
  req
    .command("update")
    .description("change a requirement's spec from a JSON or YAML patch (criteria as does/shows/checks); after approval it is a revision, with the reason")
    .argument("<code>")
    .argument("<file>", "the patch, or - for stdin")
    .option("--reason <reason>", "why it changes (after approval each change is a revision kept with it)")
    .action(async (code: string, file: string, o: { reason?: string }) => {
      const patch = { ...(readPatch(file) as Record<string, unknown>), ...(o.reason ? { reason: o.reason } : {}) };
      const r = await new LastroClient().patch<{ code: string; status: string; revision: number }>(`/projects/${project()}/requirements/${code}`, patch);
      out.result(r, () => console.log(`${r.code} updated (${r.status}${r.revision > 1 ? `, revision ${r.revision}` : ""})`));
    });
  req
    .command("elsewhere")
    .description("note in one line how the dev checks a criterion outside dev (staging, production, a real device); its tests still run in dev, and the note blocks nothing")
    .argument("<code>")
    .argument("<criterion>")
    .argument("[note]", "the check, e.g. \"staging: 30M messages in 10 minutes, commit p95 under 50 ms\"")
    .option("--clear", "remove the note")
    .action(async (code: string, criterion: string, note: string | undefined, o: { clear?: boolean }) => {
      if (!note && !o.clear) throw new Error("say the check, or --clear to remove it");
      await new LastroClient().post(`/projects/${project()}/requirements/${code}/criteria/${criterion}/elsewhere`, { note: o.clear ? null : note });
      out.result({ code, criterion, elsewhere: o.clear ? null : note }, () => console.log(o.clear ? `${code} ${criterion}: note for outside dev removed` : `${code} ${criterion}: noted for the dev, outside dev`));
    });
}
