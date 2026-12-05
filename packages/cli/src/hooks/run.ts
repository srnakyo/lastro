import { commitInfo } from "@lastro/runner";
import { OfflineError } from "../api/client";
import { readCredentials } from "../config/credentials";
import { tryRoot } from "../config/project";
import { Outbox } from "../commands/outbox";
import { changedByCommand, dirtyFingerprints } from "./changed-files";
import { contextText, type AgentContext } from "./context-text";
import { declaredRequirement } from "./declared";
import { dialectOf, type Dialect, type HookInput } from "./dialects";
import { guardToolCall, touchedFile, type LockedFile, type ToolCall } from "./guard";
import { agentEvent, answer, hookContext, type HookCtx } from "./hook-context";
import { machineReport } from "./machine";
import { HookState } from "./state";
import { stopHook } from "./stop-hook";

/** What to tell an agent in a folder with no Lastro project yet, in the way that agent calls the start workflow. */
export const unlinkedHint = (dialect: Dialect) =>
  `Lastro is set up on this machine, but this folder is not a Lastro project yet. When the person asks to use Lastro here, follow ${dialect.workflowRef("start")}: \`lastro init\` creates the project on the server and links this folder, then bring their material in as sources.`;

/** Logged in but this folder has no Lastro project yet: tell the agent how to start when the person asks for Lastro. */
function hintUnlinked(input: HookInput, dialect: Dialect) {
  if (!readCredentials(input.cwd ?? process.cwd()) || tryRoot(input.cwd ?? process.cwd())) return;
  answer(dialect.context(unlinkedHint(dialect)));
}

async function sessionStart(c: HookCtx, input: HookInput) {
  let ctx: AgentContext;
  try {
    ctx = await c.client.get<AgentContext>(`/projects/${c.project}/context`);
  } catch (error) {
    if (!(error instanceof OfflineError)) throw error;
    const runs = new Outbox(c.root).pending().length;
    return void answer(c.dialect.context(`Lastro: ${error.message}. lastro verify still runs on this machine (with the last plan) and keeps the run until the server answers${runs ? ` (${runs} kept already)` : ""}.`));
  }
  // Runs kept while the server was down are sent now.
  await new Outbox(c.root).flush(c.client).catch(() => undefined);
  await agentEvent(c, "session.start", { source: input.source ?? "startup", machine: machineReport() });
  answer(c.dialect.context(contextText(ctx)));
}

/** The person sent a prompt: the agent is at work again, on this machine. */
async function promptSubmit(c: HookCtx) {
  new HookState(c.root).heartbeatDue(c.session);
  await agentEvent(c, "session.prompt", { machine: machineReport() });
}

/** The session closed: the agent is gone from what runs now. */
const sessionEnd = (c: HookCtx, input: HookInput) => agentEvent(c, "session.end", { reason: input.reason ?? null });

/** The calls a hook input stands for: one, or each file of a patch. */
const callsOf = (input: HookInput): ToolCall[] => input.edits ?? [{ tool_name: input.tool_name ?? "", tool_input: input.tool_input ?? {}, cwd: input.cwd ?? process.cwd() }];

async function preToolUse(c: HookCtx, input: HookInput) {
  const calls = callsOf(input);
  // A sign of life a minute at most, so a long turn stays among what runs now.
  if (new HookState(c.root).heartbeatDue(c.session)) await agentEvent(c, "session.alive", { machine: machineReport() });
  if (calls.some((call) => call.tool_name === "Bash")) new HookState(c.root).keepSnapshot(input.tool_use_id ?? c.session, dirtyFingerprints(c.root));
  const locked = calls.some((call) => call.tool_name !== "Bash") ? await c.client.get<LockedFile[]>(`/projects/${c.project}/locked-tests`) : [];
  for (const call of calls) {
    const verdict = guardToolCall(call, c.root, locked);
    if (verdict.allow) continue;
    await agentEvent(c, "tool.denied", { tool: input.tool_name ?? call.tool_name, reason: verdict.reason });
    return void answer(c.dialect.deny(verdict.reason));
  }
}

/**
 * After a tool call: a declared requirement becomes the agent's own; the files it changed go to that requirement,
 * an edit by its path, a shell command by what it changed and names (not what other agents changed meanwhile).
 */
async function postToolUse(c: HookCtx, input: HookInput) {
  const state = new HookState(c.root);
  const agent = input.agent_id ?? null;
  const files = new Set<string>();
  for (const call of callsOf(input)) {
    const declared = declaredRequirement(call);
    if (declared) state.setCurrentFor(agent, declared);
    const changed = call.tool_name === "Bash" ? shellChanges(c, state, input, call) : [touchedFile(call, c.root)].filter((f): f is string => !!f);
    for (const file of changed) files.add(file);
  }
  if (files.size === 0) return;
  await c.client.post(`/projects/${c.project}/touches`, { files: [...files], branch: commitInfo(c.root).branch, requirement: state.current(agent) });
  for (const file of files) await agentEvent(c, "file.edit", { file, tool: input.tool_name });
}

function shellChanges(c: HookCtx, state: HookState, input: HookInput, call: ToolCall): string[] {
  const before = state.takeSnapshot(input.tool_use_id ?? c.session);
  const command = typeof call.tool_input.command === "string" ? call.tool_input.command : "";
  return before && command ? changedByCommand(c.root, before, command, call.cwd) : [];
}

const HANDLERS: Record<string, (c: HookCtx, input: HookInput) => Promise<void>> = {
  "session-start": sessionStart,
  "pre-tool-use": preToolUse,
  "post-tool-use": postToolUse,
  stop: (c) => stopHook(c),
  "prompt-submit": (c) => promptSubmit(c),
  "session-end": async (c, input) => void (await sessionEnd(c, input)),
};

export const HOOK_EVENTS = Object.keys(HANDLERS);

/**
 * Runs one hook of an agent (Claude Code unless named) on the JSON the agent sent. A hook never breaks the session:
 * on any error it lets the agent go on.
 */
export async function runHook(name: string, agent: string, raw: string) {
  const handler = HANDLERS[name];
  if (!handler) throw new Error(`unknown hook ${name}: use one of ${HOOK_EVENTS.join(", ")}`);
  const dialect = dialectOf(agent);
  try {
    const input = dialect.input((raw ? JSON.parse(raw) : {}) as Record<string, unknown>);
    const c = hookContext(name, input, dialect);
    if (c) await handler(c, input);
    else if (name === "session-start") hintUnlinked(input, dialect);
  } catch (error) {
    process.stderr.write(`lastro hook ${name}: ${(error as Error).message}\n`);
  }
}
