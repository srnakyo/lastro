import { commitInfo } from "@lastro/runner";
import { LastroClient, OfflineError } from "../api/client";
import { readCredentials } from "../config/credentials";
import { findRoot, linkedProject, tryRoot } from "../config/project";
import { Outbox } from "../commands/outbox";
import { runGate } from "../commands/verify-run";
import { changedByCommand, dirtyFingerprints } from "./changed-files";
import { contextText, type AgentContext } from "./context-text";
import { declaredRequirement } from "./declared";
import { guardToolCall, touchedFile, type LockedFile, type ToolCall } from "./guard";
import { machineReport } from "./machine";
import { HookState } from "./state";
import { gateKey, gatesForStop, stopDecision, stopWarning } from "./stop";

interface HookInput extends Partial<ToolCall> {
  session_id?: string;
  /** Why a session ended (SessionEnd). */
  reason?: string;
  /** Set when a subagent made the call; absent for the main agent. */
  agent_id?: string;
  tool_use_id?: string;
  hook_event_name?: string;
  source?: string;
  stop_hook_active?: boolean;
}

interface Ctx {
  client: LastroClient;
  root: string;
  project: string;
  session: string;
}

const print = (value: unknown) => process.stdout.write(`${JSON.stringify(value)}\n`);

/** Null when this repository is not set up for Lastro: hooks then stay out of the way. */
function setup(input: HookInput): Ctx | null {
  const credentials = readCredentials();
  if (!credentials) return null;
  try {
    const root = findRoot(input.cwd ?? process.cwd());
    // Only the session start may start a local server found down (without waiting for it): the other hooks are on every tool call.
    const revival = input.hook_event_name === "SessionStart" ? "kick" : "off";
    return { client: new LastroClient(credentials, revival), root, project: linkedProject(root), session: input.session_id ?? "unknown" };
  } catch {
    return null;
  }
}

/** Logged in but this folder has no Lastro project yet: tell the agent how to start when the person asks for Lastro. */
function hintUnlinked(input: HookInput) {
  if (!readCredentials(input.cwd ?? process.cwd()) || tryRoot(input.cwd ?? process.cwd())) return;
  print({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: UNLINKED_HINT } });
}

export const UNLINKED_HINT =
  "Lastro is set up on this machine, but this folder is not a Lastro project yet. When the person asks to use Lastro here, follow /lastro:start: `lastro init` creates the project on the server and links this folder, then bring their material in as sources.";

const event = (c: Ctx, kind: string, payload: Record<string, unknown> = {}) =>
  c.client.post(`/projects/${c.project}/agent-events`, { agent: "claude-code", session: c.session, kind, payload }).catch(() => undefined);

async function sessionStart(c: Ctx, input: HookInput) {
  let ctx: AgentContext;
  try {
    ctx = await c.client.get<AgentContext>(`/projects/${c.project}/context`);
  } catch (error) {
    if (!(error instanceof OfflineError)) throw error;
    const runs = new Outbox(c.root).pending().length;
    const text = `Lastro: ${error.message}. lastro verify still runs on this machine (with the last plan) and keeps the run until the server answers${runs ? ` (${runs} kept already)` : ""}.`;
    return void print({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text } });
  }
  // Runs kept while the server was down are sent now.
  await new Outbox(c.root).flush(c.client).catch(() => undefined);
  await event(c, "session.start", { source: input.source ?? "startup", machine: machineReport() });
  print({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: contextText(ctx) } });
}

/** The person sent a prompt: the agent is at work again, on this machine. */
async function promptSubmit(c: Ctx) {
  new HookState(c.root).heartbeatDue(c.session);
  await event(c, "session.prompt", { machine: machineReport() });
}

/** The session closed: the agent is gone from what runs now. */
const sessionEnd = (c: Ctx, input: HookInput) => event(c, "session.end", { reason: input.reason ?? null });

async function preToolUse(c: Ctx, input: HookInput) {
  const call = { tool_name: input.tool_name ?? "", tool_input: input.tool_input ?? {}, cwd: input.cwd ?? process.cwd() };
  // A sign of life a minute at most, so a long turn stays among what runs now.
  if (new HookState(c.root).heartbeatDue(c.session)) await event(c, "session.alive", { machine: machineReport() });
  if (call.tool_name === "Bash") new HookState(c.root).keepSnapshot(input.tool_use_id ?? c.session, dirtyFingerprints(c.root));
  const needsLocks = call.tool_name !== "Bash";
  const locked = needsLocks ? await c.client.get<LockedFile[]>(`/projects/${c.project}/locked-tests`) : [];
  const verdict = guardToolCall(call, c.root, locked);
  if (verdict.allow) return;
  await event(c, "tool.denied", { tool: call.tool_name, reason: verdict.reason });
  print({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: verdict.reason } });
}

/**
 * After a tool call: a declared requirement becomes the agent's own; the files it changed go to that requirement,
 * an edit by its path, a shell command by what it changed and names (not what other agents changed meanwhile).
 */
async function postToolUse(c: Ctx, input: HookInput) {
  const call = { tool_name: input.tool_name ?? "", tool_input: input.tool_input ?? {}, cwd: input.cwd ?? process.cwd() };
  const state = new HookState(c.root);
  const agent = input.agent_id ?? null;
  const declared = declaredRequirement(call);
  if (declared) state.setCurrentFor(agent, declared);
  const files = call.tool_name === "Bash" ? shellChanges(c, state, input, call) : [touchedFile(call, c.root)].filter((f): f is string => !!f);
  if (files.length === 0) return;
  await c.client.post(`/projects/${c.project}/touches`, { files, branch: commitInfo(c.root).branch, requirement: state.current(agent) });
  for (const file of files) await event(c, "file.edit", { file, tool: call.tool_name });
}

function shellChanges(c: Ctx, state: HookState, input: HookInput, call: ToolCall): string[] {
  const before = state.takeSnapshot(input.tool_use_id ?? c.session);
  const command = typeof call.tool_input.command === "string" ? call.tool_input.command : "";
  return before && command ? changedByCommand(c.root, before, command, call.cwd) : [];
}

interface StopPlan {
  config: { gate?: { block_agent_stop?: boolean; max_stop_blocks?: number } };
  /** Requirements whose delivery is in review or merge: there a red gate holds the agent's stop. */
  mergeHolds?: string[];
}

async function stop(c: Ctx) {
  const state = new HookState(c.root);
  const plan = await c.client.get<StopPlan>(`/projects/${c.project}/verify-plan`);
  // The agent is waiting for a verify it started: the gate it would read is about to change.
  if (state.verifyRunning()) return void (await event(c, "session.stop", { note: "lastro verify running" }));
  const current = state.current();
  const gate = { requirements: gatesForStop((await runGate(c.client, c.root, c.project)).requirements, current) };
  const key = gateKey(gate.requirements);
  // Told already: the same gate is not repeated every turn. Blocked once with this list, the agent saw it.
  if (state.settled(c.session) === key) return;
  // While building, a red gate is said, not held: it holds the delivery's review and merge.
  const holds = plan.config.gate?.block_agent_stop === true || (current !== null && (plan.mergeHolds ?? []).includes(current));
  if (!holds) {
    state.setSettled(c.session, key);
    const warning = stopWarning(gate.requirements);
    if (warning) print({ systemMessage: warning });
    return void (await event(c, "session.stop", { note: warning ? "gate red, said while building" : null }));
  }
  if (state.lastBlocked(c.session) === key) {
    state.setSettled(c.session, key);
    state.setBlocks(c.session, 0);
    return void (await event(c, "session.stop", { note: "same gate as the last block" }));
  }
  const verdict = stopDecision(gate.requirements, state.blocks(c.session), plan.config.gate?.max_stop_blocks ?? 3, state.takePause());
  if (verdict.stop) {
    state.setBlocks(c.session, 0);
    state.setSettled(c.session, verdict.note?.startsWith("gate still red") ? key : null);
    await event(c, "session.stop", { note: verdict.note ?? null });
    return;
  }
  state.setBlocks(c.session, state.blocks(c.session) + 1);
  state.setLastBlocked(c.session, key);
  await event(c, "stop.blocked", { reason: verdict.reason });
  print({ decision: "block", reason: verdict.reason });
}

const HANDLERS: Record<string, (c: Ctx, input: HookInput) => Promise<void>> = {
  "session-start": sessionStart,
  "pre-tool-use": preToolUse,
  "post-tool-use": postToolUse,
  stop: (c) => stop(c),
  "prompt-submit": (c) => promptSubmit(c),
  "session-end": async (c, input) => void (await sessionEnd(c, input)),
};

export const HOOK_EVENTS = Object.keys(HANDLERS);

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return "";
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

/** Runs one Claude Code hook. A hook never breaks the session: on any error it lets the agent go on. */
export async function runHook(name: string) {
  const handler = HANDLERS[name];
  if (!handler) throw new Error(`unknown hook ${name}: use one of ${HOOK_EVENTS.join(", ")}`);
  try {
    const raw = await readStdin();
    const input = (raw ? JSON.parse(raw) : {}) as HookInput;
    const c = setup(input);
    if (c) await handler(c, input);
    else if (name === "session-start") hintUnlinked(input);
  } catch (error) {
    process.stderr.write(`lastro hook ${name}: ${(error as Error).message}\n`);
  }
}
