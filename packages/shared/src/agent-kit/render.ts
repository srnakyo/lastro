import type { Workflow, WorkflowRef } from "./workflows";

/** The workflow's steps under its title, as an agent reads them. */
export const workflowMarkdown = (workflow: Workflow, ref: WorkflowRef) => `# ${workflow.title}\n\n${workflow.body(ref)}\n`;

/** A Claude Code skill (SKILL.md): the plugin's skills are written from the workflows, never by hand. */
export const skillMarkdown = (workflow: Workflow, ref: WorkflowRef) => `---\nname: ${workflow.name}\ndescription: ${workflow.description}\n---\n\n${workflowMarkdown(workflow, ref)}`;

/** How the Claude Code plugin calls its skills. */
export const pluginRef: WorkflowRef = (name) => `/lastro:${name}`;
