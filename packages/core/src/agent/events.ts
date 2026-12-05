import type { Prisma } from "@lastro/database";
import { AGENT_END, AGENT_HEARTBEAT, machineReportSchema, type MachineReport } from "@lastro/shared";
import { db } from "../db";
import { reportMachine } from "./machines";

/** The machine an event came from, when the hook said it; the rest of the payload is what the event keeps. */
function splitMachine(payload: Record<string, unknown>): { machine: MachineReport | null; rest: Record<string, unknown> } {
  const { machine, ...rest } = payload;
  const parsed = machineReportSchema.safeParse(machine);
  return { machine: parsed.success ? parsed.data : null, rest };
}

/** Records what an agent did in a session: tool calls, submits, blocked stops, pauses. */
export const agentEventsService = {
  /**
   * Keeps the event and moves its session along (its latest event, its machine; its end). A heartbeat only moves
   * the session: it says the agent is still at work, and is not kept as an event.
   */
  async record(projectId: string, session: { agent: string; externalId: string }, kind: string, payload: Record<string, unknown> = {}) {
    const { machine, rest } = splitMachine(payload);
    const now = new Date();
    const moved = { lastEventAt: now, lastKind: kind, ...(machine ? { host: machine.name } : {}), ...(kind === AGENT_END ? { endedAt: now } : {}) };
    const saved = await db().agentSession.upsert({
      where: { projectId_externalId: { projectId, externalId: session.externalId } },
      create: { projectId, agent: session.agent, externalId: session.externalId, ...moved },
      update: moved,
    });
    if (machine) await reportMachine(projectId, machine, now);
    if (kind !== AGENT_HEARTBEAT) await db().agentEvent.create({ data: { sessionId: saved.id, projectId, kind, payload: rest as Prisma.InputJsonValue } });
  },

  sessions(projectId: string, take = 30) {
    return db().agentSession.findMany({
      where: { projectId },
      orderBy: { startedAt: "desc" },
      take,
      include: { events: { orderBy: { createdAt: "asc" } } },
    });
  },
};
