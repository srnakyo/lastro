import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { findRoot, linkedProject } from "../config/project";
import { deliveryPanel, deliveryRow, deliveryScript, type DeliveryShown } from "./delivery-print";
import { deliveryRecordCommands } from "./delivery-records";
import { out } from "../output";

const project = () => linkedProject(findRoot());
const path = (code: string, action = "") => `/projects/${project()}/deliveries/${code.toUpperCase()}${action ? `/${action}` : ""}`;
const post = (code: string, action: string, body: unknown) => new LastroClient().post<DeliveryShown>(path(code, action), body);
const show = (d: DeliveryShown) => out.result(d, () => console.log(deliveryPanel(d)));

/** `lastro dlv`: deliveries, stage by stage and loop by loop, kept where the work is so the dev follows it. */
export function deliveryCommands(program: Command) {
  const dlv = program.command("dlv").description("deliveries: scope, requirements, plan in waves, build, local test, review, merge, production; loop by loop");
  dlv.command("list").description("the open deliveries, or every one with --all").option("--all", "closed ones too").action(async (o: { all?: boolean }) => {
    const list = await new LastroClient().get<DeliveryShown[]>(`/projects/${project()}/deliveries${o.all ? "" : "?open=1"}`);
    out.result(list, () => console.log(list.length ? list.map(deliveryRow).join("\n") : "no delivery open: lastro dlv new \"<what is asked>\""));
  });
  dlv.command("new").description("start a delivery for a piece of work asked for").argument("<title>")
    .option("--goal <text>", "the problem and its value, in the requester's words").option("--req <codes...>", "its requirements, when known")
    .action(async (title: string, o: { goal?: string; req?: string[] }) => show(await new LastroClient().post<DeliveryShown>(`/projects/${project()}/deliveries`, { title, goal: o.goal, requirements: o.req ?? [] })));
  dlv.command("show").description("where a delivery is: the stages, now, what is missing, the waves").argument("<code>")
    .action(async (code: string) => show(await new LastroClient().get<DeliveryShown>(path(code))));
  dlv.command("script").description("the test script: each criterion as a step (do, must show), with its checks").argument("<code>")
    .action(async (code: string) => {
      const d = await new LastroClient().get<DeliveryShown>(path(code));
      out.result(d, () => console.log(deliveryScript(d)));
    });
  dlv.command("answer").description("answer a scope question: problem, scope, rules, trust or size").argument("<code>").argument("<question>").argument("<answer>")
    .action(async (code: string, question: string, answer: string) => show(await post(code, "answer", { question, answer })));
  dlv.command("add").description("add requirements to a delivery").argument("<code>").argument("<requirements...>")
    .action(async (code: string, reqs: string[]) => show(await post(code, "items", { add: reqs })));
  dlv.command("remove").description("take requirements out of a delivery").argument("<code>").argument("<requirements...>")
    .action(async (code: string, reqs: string[]) => show(await post(code, "items", { remove: reqs })));
  dlv.command("plan").description("plan the loop in waves, each a comma-separated list: lastro dlv plan DLV-X REQ-A,REQ-B REQ-C").argument("<code>").argument("<waves...>")
    .action(async (code: string, waves: string[]) => show(await post(code, "plan", { waves: waves.map((w) => w.split(",").map((c) => c.trim()).filter(Boolean)) })));
  dlv.command("next").description("move on when the stage is done (after a rejection: the next loop); at the merge, say where").argument("<code>")
    .option("--commit <sha>", "the merge commit").option("--ref <reference>", "the pull request or where it was merged")
    .action(async (code: string, o: { commit?: string; ref?: string }) => show(await post(code, "next", { commit: o.commit, reference: o.ref })));
  dlv.command("back").description("go back to an earlier stage (from the build on: the next loop)").argument("<code>").requiredOption("--reason <reason>").option("--to <stage>")
    .action(async (code: string, o: { reason: string; to?: string }) => show(await post(code, "back", { reason: o.reason, to: o.to })));
  dlv.command("check").description("record a step of the test script (local test or production): lastro dlv check DLV-X REQ-A AC-1 --pass").argument("<code>").argument("[requirement]").argument("[criterion]")
    .option("--pass").option("--fail").option("--all", "every step passed").option("--note <text>").option("--via <how>", "the automated test that checked it")
    .action(async (code: string, requirement: string | undefined, criterion: string | undefined, o: { pass?: boolean; fail?: boolean; all?: boolean; note?: string; via?: string }) => {
      if (o.all) return show(await post(code, "check-all", { via: o.via, note: o.note }));
      if (!requirement || !criterion || o.pass === o.fail) throw new Error("say the requirement, the criterion and --pass or --fail (or --all)");
      show(await post(code, "check", { requirement, criterion, passed: !!o.pass, note: o.note, via: o.via }));
    });
  dlv.command("verdict").description("the review's verdict on this loop (after lastro verify --review DLV-…)").argument("<code>")
    .option("--approve").option("--changes", "changes asked: moving on opens the next loop").option("--note <text>").option("--commit <sha>", "the commit reviewed")
    .action(async (code: string, o: { approve?: boolean; changes?: boolean; note?: string; commit?: string }) => {
      if (o.approve === o.changes) throw new Error("say --approve or --changes");
      show(await post(code, "verdict", { approved: !!o.approve, note: o.note, commit: o.commit }));
    });
  deliveryRecordCommands(dlv);
}
