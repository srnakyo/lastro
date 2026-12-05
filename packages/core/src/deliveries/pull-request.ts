import { deliveryPullRequestSchema, type Actor, type DeliveryPullRequestInput } from "@lastro/shared";
import type { Tx } from "../db";
import { LastroError } from "../errors";
import type { ProjectScope } from "../scope/project-scope";
import { recordEvent, type DeliveryRef } from "./events";
import type { LoadedDelivery } from "./load";

export type PullRequest = ReturnType<typeof deliveryPullRequestSchema.parse> & { actorType: string; at: Date };

/** Two SHAs name the same commit when one starts with the other (a short SHA and the full one). */
export const sameCommit = (a: string | null | undefined, b: string | null | undefined) => {
  if (!a || !b) return false;
  const [x, y] = [a.toLowerCase(), b.toLowerCase()];
  return x.startsWith(y) || y.startsWith(x);
};

/** Records the pull request of this loop (again, when it changes: a new head, its CI, a conflict). */
export async function recordPullRequest(tx: Tx, scope: ProjectScope, ref: DeliveryRef, actor: Actor, raw: DeliveryPullRequestInput) {
  if (ref.stage === "done") throw new LastroError("INVALID_TRANSITION", `${ref.code} is done`);
  const pr = deliveryPullRequestSchema.parse(raw);
  await recordEvent(tx, scope, ref, actor, { kind: "pull_request", commit: pr.head, reference: pr.url, data: { number: pr.number ?? null, base: pr.base ?? null, mergeable: pr.mergeable, ci: pr.ci, rollback: pr.rollback ?? null } });
}

/** A person's OK to merge this loop's pull request at its head: an agent cannot give it, and it holds for that SHA only. */
export async function recordMergeOk(tx: Tx, scope: ProjectScope, ref: DeliveryRef, actor: Actor, commit: string, pr: PullRequest | null) {
  if (actor.type !== "user") throw new LastroError("HUMAN_ONLY", "the OK to merge is given by a person, in the dashboard");
  if (ref.stage !== "merge") throw new LastroError("INVALID_TRANSITION", `${ref.code} is in ${ref.stage}: the OK to merge is given at the merge`);
  if (!pr) throw new LastroError("BLOCKED", `${ref.code} has no pull request in this loop`);
  if (!sameCommit(pr.head, commit)) throw new LastroError("CONFLICT", `the pull request moved: its head is ${pr.head.slice(0, 7)} now`);
  await recordEvent(tx, scope, ref, actor, { kind: "merge_ok", commit: pr.head });
}

interface PullRequestData {
  number?: number | null;
  base?: string | null;
  mergeable?: PullRequest["mergeable"];
  ci?: PullRequest["ci"];
  rollback?: string | null;
}

/** The latest pull request recorded in this loop. */
export function pullRequestOf(events: LoadedDelivery["events"], loop: number): PullRequest | null {
  const e = events.find((x) => x.kind === "pull_request" && x.loop === loop);
  if (!e?.reference || !e.commit) return null;
  const d = e.data as PullRequestData;
  return { url: e.reference, head: e.commit, number: d.number ?? undefined, base: d.base ?? undefined, mergeable: d.mergeable ?? "unknown", ci: d.ci ?? "none", rollback: d.rollback ?? undefined, actorType: e.actorType, at: e.createdAt };
}

/** The OK to merge given in this loop for this head, by whom and when. */
export function mergeOkOf(events: LoadedDelivery["events"], loop: number, head: string | null) {
  const e = events.find((x) => x.kind === "merge_ok" && x.loop === loop && sameCommit(x.commit, head));
  return e ? { commit: e.commit as string, actorId: e.actorId, at: e.createdAt } : null;
}
