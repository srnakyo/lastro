export const WORKFLOW_NAMES = ["start", "intake", "spec", "build", "report", "triage"] as const;
export type WorkflowName = (typeof WORKFLOW_NAMES)[number];

/** How an agent calls a workflow: "/lastro:build" in Claude Code, "/lastro-build" in Gemini CLI... */
export type WorkflowRef = (name: WorkflowName) => string;

/**
 * One way of working with Lastro, written once for every agent: a skill in Claude Code, a prompt of the MCP
 * server, a custom command in Codex, Gemini CLI and Cursor.
 */
export interface Workflow {
  name: WorkflowName;
  title: string;
  /** When an agent should use it, in the words a person would say. */
  description: string;
  /** What the person may pass when calling it as a command or prompt. */
  argument?: { name: string; description: string };
  /** The steps, in Markdown, with each mention of another workflow written as this agent calls it. */
  body: (ref: WorkflowRef) => string;
}
