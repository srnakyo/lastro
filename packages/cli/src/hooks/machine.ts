import { cpus, freemem, hostname, loadavg, totalmem } from "node:os";

const MB = 1024 * 1024;
/** How many agents a machine takes at once when LASTRO_AGENT_SLOTS does not say. */
export const DEFAULT_SLOTS = 4;

function slotsOf(raw: string | undefined) {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 256 ? n : DEFAULT_SLOTS;
}

/**
 * The machine this agent runs on, for the panel's runtimes: its name (LASTRO_MACHINE_NAME, else the host name),
 * how many agents it takes at once (LASTRO_AGENT_SLOTS), its memory and its one-minute load.
 */
export function machineReport(env: Record<string, string | undefined> = process.env) {
  return {
    name: (env.LASTRO_MACHINE_NAME?.trim() || hostname() || "this machine").slice(0, 120),
    cpus: Math.max(1, cpus().length),
    memoryMb: Math.round(totalmem() / MB),
    freeMb: Math.round(freemem() / MB),
    load: Math.round((loadavg()[0] ?? 0) * 100) / 100,
    slots: slotsOf(env.LASTRO_AGENT_SLOTS),
  };
}
