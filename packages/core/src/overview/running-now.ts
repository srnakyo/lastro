import { RUNNING_WINDOW_MS, WAITING_WINDOW_MS, projectState, sessionState, type SessionState } from "../agent/running";
import { recentMachines } from "../agent/machines";
import { db } from "../db";
import { currentDelivery } from "../deliveries/current";

type Session = { projectId: string; host: string | null; lastEventAt: Date | null; state: SessionState | null; project: { key: string; name: string } };

/** The sessions of the workspace that are at work or waiting for the person now. */
async function liveSessions(workspaceId: string, now: Date): Promise<Session[]> {
  const since = new Date(now.getTime() - Math.max(RUNNING_WINDOW_MS, WAITING_WINDOW_MS));
  const rows = await db().agentSession.findMany({
    where: { project: { workspaceId, archivedAt: null }, endedAt: null, lastEventAt: { gte: since } },
    select: { projectId: true, host: true, lastEventAt: true, lastKind: true, project: { select: { key: true, name: true } } },
  });
  return rows.map((r) => ({ ...r, state: sessionState(r.lastKind, r.lastEventAt, now) })).filter((r) => r.state !== null);
}

/** One project with agents now: running or waiting, how many, on which machines, and its current delivery. */
async function projectNow(sessions: Session[]) {
  const first = sessions[0] as Session;
  const last = Math.max(...sessions.map((s) => s.lastEventAt?.getTime() ?? 0));
  return {
    key: first.project.key,
    name: first.project.name,
    state: projectState(sessions.map((s) => s.state)) as SessionState,
    running: sessions.filter((s) => s.state === "running").length,
    waiting: sessions.filter((s) => s.state === "waiting").length,
    hosts: [...new Set(sessions.map((s) => s.host).filter((h): h is string => !!h))].sort(),
    lastEventAt: new Date(last),
    delivery: await currentDelivery(first.projectId),
  };
}

/**
 * What runs in the workspace now: each project with an agent at work (or done with its turn and waiting for the
 * person), the latest first, and the machines heard from lately with how many of their agent slots are in use.
 */
export async function runningNow(workspaceId: string, now = new Date()) {
  const sessions = await liveSessions(workspaceId, now);
  const byProject = new Map<string, Session[]>();
  for (const s of sessions) byProject.set(s.projectId, [...(byProject.get(s.projectId) ?? []), s]);
  const projects = (await Promise.all([...byProject.values()].map(projectNow))).sort((a, b) => b.lastEventAt.getTime() - a.lastEventAt.getTime());
  const machines = (await recentMachines(workspaceId, now)).map((m) => {
    const inUse = sessions.filter((s) => s.state === "running" && s.host === m.name).length;
    return { name: m.name, cpus: m.cpus, memoryMb: m.memoryMb, freeMb: m.freeMb, load: m.load, slots: m.slots, inUse, seenAt: m.seenAt };
  });
  return { projects, machines };
}

export type RunningNow = Awaited<ReturnType<typeof runningNow>>;
