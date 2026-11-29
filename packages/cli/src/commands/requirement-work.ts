import { projectConfigSchema, suggestTests } from "@lastro/shared";
import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { findRoot, linkedProject } from "../config/project";
import { HookState } from "../hooks/state";

const project = () => linkedProject(findRoot());

interface Requirement {
  code: string;
  status: string;
  type: string;
  criteria: { code: string; tests: { testRef: string }[] }[];
}

/** The tests a requirement still misses, as lines to print after what `req work` says. */
async function missingTests(client: LastroClient, r: Requirement) {
  const config = projectConfigSchema.parse((await client.get<{ config: unknown }>(`/projects/${project()}`)).config);
  const lines = suggestTests({ code: r.code, type: r.type, criteria: r.criteria.map((c) => ({ code: c.code, tests: c.tests.map((t) => t.testRef) })) }, config);
  return lines.length ? `\ntests still missing (the first verify links them by name):\n${lines.map((s) => `  ${s}`).join("\n")}` : "";
}

/** `lastro req work` and `lastro req elsewhere`: say what you work on, see the tests it misses, note a check for outside dev. */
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
      if (r.status === "specified" || r.status === "approved") return console.log(`working on ${code} (${r.status}): write its tests first; \`lastro verify ${code}\` records their red, approves and starts it${missing}`);
      console.log(`working on ${code}: the files you change now count for it${missing}`);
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
      console.log(o.clear ? `${code} ${criterion}: note for outside dev removed` : `${code} ${criterion}: noted for the dev, outside dev`);
    });
}
