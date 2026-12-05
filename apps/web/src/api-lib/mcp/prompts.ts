import { WORKFLOWS, workflowMarkdown, type Workflow, type WorkflowRef } from "@lastro/shared";

/** How a prompt names another workflow: each client shows prompts its own way (/mcp__lastro__build, /build...). */
const promptRef: WorkflowRef = (name) => `the Lastro ${name} workflow (the \`${name}\` prompt)`;

const asPrompt = (w: Workflow) => ({
  name: w.name,
  title: w.title,
  description: w.description,
  arguments: w.argument ? [{ name: w.argument.name, description: w.argument.description, required: false }] : [],
});

/** The ways of working with Lastro, as prompts: the same workflows the Claude Code plugin has as skills. */
export const listPrompts = () => ({ prompts: WORKFLOWS.map(asPrompt) });

/** A workflow as the message to start it with, and what the person passed, when they did. */
export function getPrompt(name: unknown, args: unknown): { description: string; messages: { role: "user"; content: { type: "text"; text: string } }[] } | null {
  const workflow = WORKFLOWS.find((w) => w.name === name);
  if (!workflow) return null;
  const given = workflow.argument && typeof args === "object" && args !== null ? (args as Record<string, unknown>)[workflow.argument.name] : undefined;
  const text = workflowMarkdown(workflow, promptRef) + (typeof given === "string" && given.trim() ? `\n${workflow.argument?.name}: ${given.trim()}\n` : "");
  return { description: workflow.description, messages: [{ role: "user", content: { type: "text", text } }] };
}
