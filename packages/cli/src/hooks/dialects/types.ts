import type { ToolCall } from "../guard";

/** A hook's input as the runner reads it, whatever agent sent it: Claude Code's names and fields. */
export interface HookInput extends Partial<ToolCall> {
  session_id?: string;
  /** Why a session ended (SessionEnd). */
  reason?: string;
  /** Set when a subagent made the call; absent for the main agent. */
  agent_id?: string;
  tool_use_id?: string;
  hook_event_name?: string;
  source?: string;
  stop_hook_active?: boolean;
  /** One agent tool call can stand for several edits (a Codex patch touches several files): each as an edit or a write. */
  edits?: ToolCall[];
}

/**
 * How one agent speaks to its hooks: what it sends on stdin and what it reads back. The runner works in
 * Claude Code's terms; each dialect translates its agent's input in and the runner's answers out.
 */
export interface Dialect {
  /** The agent's name, as the dashboard shows who is at work. */
  agent: string;
  /** How the agent calls one of Lastro's workflows, for the hints the hooks give. */
  workflowRef: (name: string) => string;
  input(raw: Record<string, unknown>): HookInput;
  /** Context for the agent at session start. */
  context(text: string): unknown;
  /** Refuses a tool call, saying why. */
  deny(reason: string): unknown;
  /** Keeps the agent going instead of stopping, with what is missing. */
  block(reason: string): unknown;
  /** A line for the person when the turn ends, holding nothing; null when the agent has no place for it. */
  warn(text: string): unknown;
}
