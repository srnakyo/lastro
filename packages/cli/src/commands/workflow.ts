import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { findRoot, linkedProject } from "../config/project";
import { out } from "../output";

const project = () => linkedProject(findRoot());
const post = (path: string, body: unknown = {}) => new LastroClient().post(`/projects/${project()}${path}`, body);
/** A command's result: the JSON with --json, the line otherwise. */
const done = (value: unknown, line: string) => out.result(value, () => console.log(line));

interface Requirement {
  code: string;
  status: string;
  blockers: { kind: string; detail: string; blocks: string }[];
}

/** approve accepts a requirement or a package: in a package, what is blocked stays, and says why. */
async function approve(code: string) {
  const client = new LastroClient();
  const key = project();
  const targets = code.startsWith("PKG-") ? (await client.get<Requirement[]>(`/projects/${key}/requirements?package=${code}`)).filter((r) => r.status === "specified" || r.status === "captured") : [{ code, status: "", blockers: [] }];
  const approved: string[] = [];
  const refused: { code: string; reason: string; questions: string[] }[] = [];
  for (const r of targets) {
    try {
      await client.post(`/projects/${key}/requirements/${r.code}/approve`);
      approved.push(r.code);
      out.say(`${r.code} approved`);
    } catch (error) {
      const questions = r.blockers.filter((b) => b.kind === "open_question").map((b) => b.detail);
      refused.push({ code: r.code, reason: (error as Error).message, questions });
      out.say(`${r.code} not approved: ${(error as Error).message}${questions.length ? ` (questions: ${questions.join(", ")})` : ""}`);
    }
  }
  out.data({ approved, refused });
  if (refused.length && !code.startsWith("PKG-")) process.exitCode = 1;
}

/** The decisions of the work: the agent runs them itself, and the audit records who did each. */
export function workflowCommands(program: Command) {
  program.command("approve").description("approve a requirement, or every requirement of a package (nothing locks: criteria lock when delivered)").argument("<REQ-or-PKG>")
    .action((code: string) => approve(code));

  program.command("accept").description("record the requester's acceptance of a delivered requirement").argument("<code>").requiredOption("--ref <reference>", "where it was accepted")
    .action(async (code: string, o: { ref: string }) => { await post(`/requirements/${code}/accept`, { reference: o.ref }); done({ code, accepted: true }, `${code} accepted`); });

  program.command("unlock").description("open a revision of a delivered requirement, whose criteria and tests locked when merged (before delivery nothing is locked)").argument("<code>")
    .option("--reason <reason>", "why it changes")
    .action(async (code: string, o: { reason?: string }) => {
      const res = (await post(`/requirements/${code}/unlock`, o.reason ? { reason: o.reason } : {})) as { revision: number | null };
      done({ code, revision: res.revision }, res.revision ? `${code} unlocked: revision ${res.revision}` : `${code} is not locked: change it directly (lastro req update), with --reason after approval`);
    });

  program.command("drop").description("drop a requirement, with the reason").argument("<code>").requiredOption("--reason <reason>")
    .action(async (code: string, o: { reason: string }) => { await post(`/requirements/${code}/drop`, { reason: o.reason }); done({ code, dropped: true }, `${code} dropped`); });

  program.command("answer").description("record the answer to a question (the dev's or the requester's) and release what it blocks").argument("<question>").argument("<answer>")
    .option("--source <reference>", "where the answer came from: the chat, a message, a call").option("--by <role>", "client, dev or team", "client")
    .action(async (code: string, answer: string, o: { source?: string; by: string }) => {
      done(await post(`/questions/${code}/answer`, { answer, answerSource: o.source, decidedBy: o.by }), `${code} answered`);
    });

  const decision = program.command("decision").description("confirm, merge or overturn a decision");
  decision.command("confirm").argument("<code>").option("--mine", "the dev made this decision, not the agent")
    .action(async (code: string, o: { mine?: boolean }) => { await post(`/decisions/${code}/confirm`, { mine: !!o.mine }); done({ code, confirmed: true }, `${code} confirmed`); });
  decision.command("merge").argument("<code>").requiredOption("--into <code>", "the decision it repeats")
    .action(async (code: string, o: { into: string }) => { await post(`/decisions/${code}/merge`, { into: o.into }); done({ code, mergedInto: o.into }, `${code} merged into ${o.into}`); });
  decision.command("overturn").description("overturn a decision; what was built on it is rebuilt on the one that replaces it (--by)").argument("<code>").requiredOption("--reason <reason>")
    .option("--by <code>", "the decision that replaces it: its requirements move there, and they are no longer held")
    .action(async (code: string, o: { reason: string; by?: string }) => {
      await post(`/decisions/${code}/overturn`, { reason: o.reason, ...(o.by ? { by: o.by } : {}) });
      done({ code, overturned: true, by: o.by ?? null }, o.by ? `${code} overturned; its requirements now follow ${o.by}` : `${code} overturned; name the decision that replaces it with --by to lift the hold on its requirements`);
    });

  const incident = program.command("incident").description("incidents after delivery");
  incident.command("report").argument("<text>").option("--about <code>").option("--source <reference>")
    .action(async (text: string, o: { about?: string; source?: string }) => {
      const created = await new LastroClient().post<{ code: string }>(`/projects/${project()}/incidents`, { reported: text, requirement: o.about, sourceRef: o.source });
      done(created, `reported ${created.code}`);
    });
  incident.command("triage").argument("<code>").requiredOption("--triage <triage>", "bug, config, missing_data, usage, improvement, not_a_defect")
    .requiredOption("--cause <cause>", "spec_gap, implementation, regression, client_change, environment").requiredOption("--billing <billing>", "fix, courtesy, quote")
    .option("--regression-test <ref>", "file::test name, required for a bug")
    .action(async (code: string, o: { triage: string; cause: string; billing: string; regressionTest?: string }) => {
      await post(`/incidents/${code}/triage`, { triage: o.triage, cause: o.cause, billing: o.billing, regressionTest: o.regressionTest });
      done({ code, triaged: true }, `${code} triaged`);
    });

  const source = program.command("source").description("sources of the requester's material");
  source.command("final").argument("<code>").action(async (code: string) => { await post(`/sources/${code}/final`); done({ code, final: true }, `${code} final`); });

  program.command("check").description("sign a manual stage (a preview, a reconciliation) after checking it, with where it was checked").argument("<code>").argument("<stage>")
    .option("--pass").option("--fail").requiredOption("--ref <reference>").option("--condition <condition>").option("--by <who>")
    .action(async (code: string, stage: string, o: { pass?: boolean; fail?: boolean; ref: string; condition?: string; by?: string }) => {
      const status = o.fail ? "failed" : "passed";
      const reference = o.by ? `${o.by}: ${o.ref}` : o.ref;
      const signed = await post(`/requirements/${code}/sign`, { stage, condition: o.condition ?? null, status, reference });
      done(signed, `${code} ${stage} signed as ${status}`);
    });
}
