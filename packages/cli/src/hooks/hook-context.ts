import { LastroClient } from "../api/client";
import { readCredentials } from "../config/credentials";
import { findRoot, linkedProject } from "../config/project";
import type { Dialect, HookInput } from "./dialects";

/** What a hook works with: the server, the repository and its project, the agent's session and how it speaks. */
export interface HookCtx {
  client: LastroClient;
  root: string;
  project: string;
  session: string;
  dialect: Dialect;
}

/** Writes an answer for the agent; nothing when the dialect has nothing to say. */
export const answer = (value: unknown) => {
  if (value !== null && value !== undefined) process.stdout.write(`${JSON.stringify(value)}\n`);
};

/** Null when this repository is not set up for Lastro: hooks then stay out of the way. */
export function hookContext(event: string, input: HookInput, dialect: Dialect): HookCtx | null {
  const credentials = readCredentials(input.cwd ?? process.cwd());
  if (!credentials) return null;
  try {
    const root = findRoot(input.cwd ?? process.cwd());
    // Only the session start may start a local server found down (without waiting for it): the other hooks are on every tool call.
    const revival = event === "session-start" ? "kick" : "off";
    return { client: new LastroClient(credentials, revival), root, project: linkedProject(root), session: input.session_id ?? "unknown", dialect };
  } catch {
    return null;
  }
}

/** How long a hook waits for the server to take an event: the agent's tool call waits on the hook. */
export const EVENT_TIMEOUT_MS = 3_000;

/** What the agent did, for the dashboard: what runs now and the history. A hook never fails on it, nor waits long. */
export const agentEvent = (c: HookCtx, kind: string, payload: Record<string, unknown> = {}) =>
  c.client.post(`/projects/${c.project}/agent-events`, { agent: c.dialect.agent, session: c.session, kind, payload }, { timeoutMs: EVENT_TIMEOUT_MS }).catch(() => undefined);
