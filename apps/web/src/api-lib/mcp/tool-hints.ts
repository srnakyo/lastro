import type { ToolName } from "./catalog";

interface Hint {
  title: string;
  /** Reads only. */
  read?: true;
  /** Changes or removes what was there (an update, a replacement, a step back), not only adds. */
  destructive?: true;
  /** Calling it again with the same arguments changes nothing more. */
  idempotent?: true;
}

/**
 * How each tool behaves, for the agent and its client to decide what to allow without asking: every tool has
 * one, so a new tool cannot ship without saying whether it only reads.
 */
export const TOOL_HINTS: Record<ToolName, Hint> = {
  lastro_context: { title: "Project context", read: true },
  lastro_list: { title: "List requirements", read: true },
  lastro_get_requirement: { title: "Read a requirement", read: true },
  lastro_get_source: { title: "Read a source passage", read: true },
  lastro_gate_status: { title: "What holds the gate", read: true },
  lastro_glossary: { title: "Glossary and invariants", read: true },
  lastro_deliveries: { title: "List deliveries", read: true },
  lastro_delivery: { title: "Read a delivery", read: true },
  lastro_propose_requirements: { title: "Propose requirements" },
  lastro_update_requirement: { title: "Change a requirement", destructive: true },
  lastro_record_decision: { title: "Record a decision" },
  lastro_ask: { title: "Ask the developer or the requester" },
  lastro_answer: { title: "Record an answer" },
  lastro_approve: { title: "Approve a requirement", idempotent: true },
  lastro_unlock: { title: "Unlock a delivered requirement", destructive: true },
  lastro_decision: { title: "Confirm or overturn a decision", destructive: true },
  lastro_note_elsewhere: { title: "Note a check outside dev", destructive: true, idempotent: true },
  lastro_link_test: { title: "Link a test to a criterion", idempotent: true },
  lastro_unlink_test: { title: "Take a test off a criterion", destructive: true },
  lastro_mark_preexisting: { title: "Mark a behavior that already existed" },
  lastro_start: { title: "Start a requirement" },
  lastro_verify: { title: "Verify the work" },
  lastro_submit: { title: "Declare a requirement done" },
  lastro_pause: { title: "Pause with a reason", idempotent: true },
  lastro_report_incident: { title: "Report an incident" },
  lastro_put_diagram: { title: "Draw a system diagram", destructive: true, idempotent: true },
  lastro_delivery_create: { title: "Start a delivery" },
  lastro_delivery_answer: { title: "Answer a scope question", destructive: true },
  lastro_delivery_items: { title: "Add or take out requirements", destructive: true },
  lastro_delivery_plan: { title: "Plan the waves", destructive: true },
  lastro_delivery_next: { title: "Move the delivery on" },
  lastro_delivery_back: { title: "Go back a stage", destructive: true },
  lastro_delivery_check: { title: "Check a step of the script" },
  lastro_delivery_critique: { title: "Record a critic's reading" },
  lastro_delivery_pull_request: { title: "Record the pull request" },
  lastro_delivery_production: { title: "Check in production" },
  lastro_delivery_verdict: { title: "Record the review's verdict" },
};

/** The MCP annotations of a tool. Nothing reaches outside Lastro and the project, so none is open-world. */
export function annotations(name: ToolName) {
  const hint = TOOL_HINTS[name];
  return { title: hint.title, readOnlyHint: hint.read === true, destructiveHint: hint.destructive === true, idempotentHint: hint.read === true || hint.idempotent === true, openWorldHint: false };
}
