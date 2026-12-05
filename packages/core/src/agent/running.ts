import { AGENT_END, AGENT_STOP_KINDS } from "@lastro/shared";

/** A working agent shows a sign of life at least this often (its hooks, its heartbeat). */
export const RUNNING_WINDOW_MS = 15 * 60_000;
/** An agent whose turn ended stays this long as waiting for the person, then leaves. */
export const WAITING_WINDOW_MS = 10 * 60_000;

export type SessionState = "running" | "waiting";

/** Whether a session is at work now, waiting for the person after its turn, or neither (gone quiet, long done). */
export function sessionState(lastKind: string | null, lastEventAt: Date | null, now: Date): SessionState | null {
  if (!lastEventAt || lastKind === AGENT_END) return null;
  const age = now.getTime() - lastEventAt.getTime();
  if ((AGENT_STOP_KINDS as readonly string[]).includes(lastKind ?? "")) return age <= WAITING_WINDOW_MS ? "waiting" : null;
  return age <= RUNNING_WINDOW_MS ? "running" : null;
}

/** The sessions of a project as one state: running when any one runs, else waiting when any one waits. */
export function projectState(states: (SessionState | null)[]): SessionState | null {
  if (states.includes("running")) return "running";
  return states.includes("waiting") ? "waiting" : null;
}
