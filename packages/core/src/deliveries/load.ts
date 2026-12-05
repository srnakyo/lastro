import { projectConfigSchema, type DeliveryStage } from "@lastro/shared";
import type { Tx } from "../db";
import { notFound } from "../errors";

const criteriaSelect = { orderBy: { position: "asc" }, select: { code: true, text: true, does: true, shows: true, checks: true, elsewhere: true, tests: { select: { testRef: true } } } } as const;

/** A delivery with everything its view and its conditions read. */
export async function loadDelivery(tx: Tx, projectId: string, code: string) {
  const delivery = await tx.delivery.findUnique({
    relationLoadStrategy: "join",
    where: { projectId_code: { projectId, code } },
    include: {
      answers: { orderBy: { answeredAt: "asc" } },
      items: { orderBy: [{ wave: "asc" }, { position: "asc" }], include: { requirement: { select: { id: true, code: true, title: true, type: true, status: true, revision: true, where: true, criteria: criteriaSelect } } } },
    },
  });
  if (!delivery) throw notFound(`delivery ${code}`);
  const [checks, events, loopStart] = await Promise.all([
    tx.deliveryCheck.findMany({ where: { deliveryId: delivery.id, loop: delivery.loop }, orderBy: { checkedAt: "asc" }, include: { requirement: { select: { code: true } } } }),
    tx.deliveryEvent.findMany({ where: { deliveryId: delivery.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    loopStartedAt(tx, delivery.id, delivery.loop, delivery.createdAt),
  ]);
  const refs = delivery.items.flatMap((i) => i.requirement.criteria.flatMap((c) => c.tests.map((t) => t.testRef)));
  const [reviews, tests, app] = await Promise.all([reviewRuns(tx, delivery.items.map((i) => i.requirement.id), loopStart), testsOf(tx, projectId, refs), appOf(tx, projectId)]);
  return { delivery, checks, events, loopStart, reviews, tests, app };
}

/** The latest result of each test the criteria link, and how long it took: the steps' state and what is left. */
async function testsOf(tx: Tx, projectId: string, refs: string[]) {
  if (refs.length === 0) return new Map<string, { status: string | null; durationMs: number | null }>();
  const rows = await tx.test.findMany({ where: { projectId, ref: { in: [...new Set(refs)] } }, select: { ref: true, lastStatus: true, lastDurationMs: true } });
  return new Map(rows.map((r) => [r.ref, { status: r.lastStatus, durationMs: r.lastDurationMs }]));
}

/** Where the app being built opens, from the project's configuration. */
async function appOf(tx: Tx, projectId: string) {
  const project = await tx.project.findUnique({ where: { id: projectId }, select: { config: true } });
  const app = project ? projectConfigSchema.safeParse(project.config).data?.app : undefined;
  return { localUrl: app?.local_url ?? null, productionUrl: app?.production_url ?? null };
}

export type LoadedDelivery = Awaited<ReturnType<typeof loadDelivery>>;

/** When this loop started: the event that opened it, or the delivery's creation for the first. */
async function loopStartedAt(tx: Tx, deliveryId: string, loop: number, createdAt: Date): Promise<Date> {
  if (loop === 1) return createdAt;
  const opened = await tx.deliveryEvent.findFirst({ where: { deliveryId, kind: "loop", loop }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  return opened?.createdAt ?? createdAt;
}

/** The latest review run of each requirement since the loop started: its run, and whether every stage passed. */
async function reviewRuns(tx: Tx, requirementIds: string[], since: Date) {
  if (requirementIds.length === 0) return new Map<string, { runId: string; passed: boolean; startedAt: Date; commit: string | null }>();
  const stages = await tx.runStage.findMany({
    where: { requirementId: { in: requirementIds }, run: { review: true, proof: false, startedAt: { gte: since } } },
    orderBy: { run: { startedAt: "desc" } },
    select: { requirementId: true, status: true, run: { select: { id: true, startedAt: true, commit: true } } },
  });
  const out = new Map<string, { runId: string; passed: boolean; startedAt: Date; commit: string | null }>();
  for (const s of stages) {
    if (!s.requirementId) continue;
    const latest = out.get(s.requirementId);
    if (latest && latest.runId !== s.run.id) continue;
    out.set(s.requirementId, { runId: s.run.id, startedAt: s.run.startedAt, commit: s.run.commit, passed: (latest?.passed ?? true) && s.status === "passed" });
  }
  return out;
}

/** The latest verdict of this loop, from the events. */
export function latestVerdict(events: LoadedDelivery["events"], loop: number) {
  const event = events.find((e) => e.kind === "verdict" && e.loop === loop);
  if (!event) return null;
  return { approved: (event.data as { approved?: boolean }).approved === true, note: event.reason, commit: event.commit, actorType: event.actorType, at: event.createdAt };
}

export const stageOf = (s: string) => s as DeliveryStage;
