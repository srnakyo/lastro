import { z } from "zod";

/**
 * A machine where agents run, as the agent's hook reports it with its heartbeat: how many agents it takes at
 * once (LASTRO_AGENT_SLOTS on that machine, 4 by default), its memory and its one-minute load.
 */
export const machineReportSchema = z.object({
  name: z.string().trim().min(1).max(120),
  cpus: z.number().int().min(1).max(4096),
  memoryMb: z.number().int().min(0),
  freeMb: z.number().int().min(0),
  load: z.number().min(0).max(100_000),
  slots: z.number().int().min(1).max(256),
});
export type MachineReport = z.infer<typeof machineReportSchema>;

/** The agent's turn ended: it waits for the person. */
export const AGENT_STOP_KINDS = ["session.stop"] as const;

/** The session closed: the agent is gone. */
export const AGENT_END = "session.end";

/** A sign of life the hook sends while the agent works: it moves the session along, and no event is kept for it. */
export const AGENT_HEARTBEAT = "session.alive";
