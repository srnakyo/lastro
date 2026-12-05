import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { findRoot, linkedProject } from "../config/project";
import { deliveryPanel, type DeliveryShown } from "./delivery-print";
import { out } from "../output";

const post = (code: string, action: string, body: unknown) => new LastroClient().post<DeliveryShown>(`/projects/${linkedProject(findRoot())}/deliveries/${code.toUpperCase()}/${action}`, body);
const show = (d: DeliveryShown) => out.result(d, () => console.log(deliveryPanel(d)));

/** One of --running, --ok or --changes, said once. */
function verdictOf(o: { running?: boolean; ok?: boolean; changes?: boolean }) {
  const said = (["running", "ok", "changes"] as const).filter((v) => o[v]);
  if (said.length !== 1) throw new Error("say one of --running, --ok or --changes");
  return said[0];
}

/** `lastro dlv critic`, `pr` and `prod`: what the critics said, the pull request, and the check in production. */
export function deliveryRecordCommands(dlv: Command) {
  dlv.command("critic").description("what a critic with a clean context said of a stage; until it says ok, it holds the stage").argument("<code>").argument("<critic>")
    .option("--running", "it is reading").option("--ok").option("--changes", "it asks for changes").option("--note <text>").option("--stage <stage>", "the stage it read (the current one by default)")
    .action(async (code: string, critic: string, o: { running?: boolean; ok?: boolean; changes?: boolean; note?: string; stage?: string }) =>
      show(await post(code, "critique", { critic, verdict: verdictOf(o), note: o.note, stage: o.stage })));
  dlv.command("pr").description("the pull request of this loop; send it again when its head, CI or conflicts change").argument("<code>").argument("<url>")
    .requiredOption("--head <sha>", "its head commit").option("--number <n>").option("--base <branch>")
    .option("--mergeable <state>", "clean, conflict or unknown", "unknown").option("--ci <state>", "passed, failed, pending or none", "none").option("--rollback <text>", "how to undo it")
    .action(async (code: string, url: string, o: { head: string; number?: string; base?: string; mergeable: string; ci: string; rollback?: string }) =>
      show(await post(code, "pull-request", { url, head: o.head, number: o.number ? Number(o.number) : undefined, base: o.base, mergeable: o.mergeable, ci: o.ci, rollback: o.rollback })));
  const prod = dlv.command("prod").description("the automated check in production: start it, record each step with lastro dlv check --via, end it");
  prod.command("start").description("start the automated check in production").argument("<code>").option("--url <url>", "where it runs (the project's production address by default)").option("--account <name>", "the test account it signs in with").option("--commit <sha>")
    .option("--step <steps...>", "the steps it runs, as REQ-X:AC-1 (every step with a test by default)")
    .action(async (code: string, o: { url?: string; account?: string; commit?: string; step?: string[] }) => {
      const auto = o.step?.map((s) => { const [requirement, criterion] = s.split(":"); return { requirement, criterion }; });
      show(await post(code, "production", { action: "start", url: o.url, account: o.account, commit: o.commit, auto }));
    });
  prod.command("end").description("end the automated check in production").argument("<code>").action(async (code: string) => show(await post(code, "production", { action: "end" })));
}
