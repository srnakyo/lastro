import { REQUIREMENT_STATUSES, ROLES, systemDiagramInputSchema, decisionInputSchema, questionInputSchema, requirementInputSchema, requirementUpdateSchema, incidentInputSchema } from "@lastro/shared";
import { z } from "zod";
import { DELIVERY_TOOLS } from "./delivery-catalog";
import { annotations, TOOL_HINTS } from "./tool-hints";

const code = z.string().describe("Requirement code, like REQ-K7Q2M");

/** A tool that answers a list: its structured content is { items }, as every list's (see results.ts). */
const items = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item) });

/** Tools an agent can call: the whole work, approving, unlocking and answering included (the audit records who). */
export const TOOLS = {
  lastro_context: { description: "Start of every session and after every compaction: active requirements, glossary, invariants, layout contract, recent decisions and open questions.", input: z.object({}) },
  lastro_list: { description: "List requirements, optionally by status, type or package.", input: z.object({ status: z.enum(REQUIREMENT_STATUSES).optional(), type: z.string().optional(), package: z.string().optional() }), output: items(z.object({ code: z.string(), title: z.string(), status: z.enum(REQUIREMENT_STATUSES), type: z.string(), blockers: z.array(z.string()).describe("What holds it back, by kind") })) },
  lastro_get_requirement: { description: "One requirement with its quotes, the source passages around them, criteria, tests, decisions, questions and what holds it back.", input: z.object({ code }) },
  lastro_get_source: { description: "Passages of a source under an anchor, from its latest version.", input: z.object({ source: z.string(), anchor: z.string() }) },
  lastro_propose_requirements: { description: "Propose requirements from a source. Each needs a literal quote with its anchor; they start captured; Lastro approves them once their criteria have tests.", input: z.object({ requirements: z.array(requirementInputSchema) }) },
  lastro_update_requirement: { description: "Fill or change spec fields. Write criteria as a script: does (what the person or the system does), shows (what must show), checks (screen, rule or data: where it shows, which decides the test). After approval a change is a revision: give its reason (patch.reason); the work goes on, nothing to unlock or approve again.", input: z.object({ code, patch: requirementUpdateSchema }) },
  lastro_record_decision: { description: "Record an assumption or decision instead of deciding silently. It starts as proposed. When the dev already decided it (in chat, a call, a document), pass madeBy: \"person\" and sourceRef with where they said it: it is shown as theirs and waits only for them to check the record.", input: decisionInputSchema },
  lastro_ask: { description: "Ask the dev or the requester, only what is out of scope or ambiguous (a product decision), never about the process. A blocking question holds back only its requirements.", input: questionInputSchema },
  lastro_answer: { description: "Record the answer to a question (the dev's in the chat, or the requester's) and release what it blocks.", input: z.object({ question: z.string(), answer: z.string().min(1), source: z.string().optional(), by: z.enum(ROLES).default("dev") }) },
  lastro_approve: { description: "Approve a requirement's spec (nothing locks: criteria lock when it is delivered). A verify does it by itself once every criterion has its tests.", input: z.object({ code }) },
  lastro_unlock: { description: "Open a revision of a delivered (merged) requirement, whose criteria and tests were locked when merged. Before delivery nothing is locked: change the requirement directly.", input: z.object({ code, reason: z.string().optional() }) },
  lastro_decision: { description: "Confirm or overturn a decision. Overturning sends what was built on it back to building and holds it until the decision that replaces it is named (replacedBy), where its requirements move.", input: z.object({ decision: z.string(), action: z.enum(["confirm", "overturn"]), reason: z.string().optional(), replacedBy: z.string().optional() }) },
  lastro_note_elsewhere: { description: "Note in one line how the dev checks a criterion outside dev (staging, production, a real device). Its tests still run in dev; the note blocks nothing. note: null removes it.", input: z.object({ code, criterion: z.string(), note: z.string().nullable() }) },
  lastro_link_test: { description: "Link a test ('file::test name' as in JUnit) to an acceptance criterion. On a delivered (locked) criterion the new test is sealed into the lock.", input: z.object({ code, criterion: z.string(), test: z.string() }) },
  lastro_unlink_test: { description: "Take a test off a criterion, as long as the criterion keeps a test (link its replacement first).", input: z.object({ code, criterion: z.string(), test: z.string() }) },
  lastro_mark_preexisting: { description: "Say a criterion's tests check a behavior that already existed, so they cannot fail first: Lastro records it as a proposed decision the dev may overturn and stops asking those tests to fail first. Never break working code to get a red run.", input: z.object({ code, criterion: z.string(), reason: z.string().min(1) }) },
  lastro_start: { description: "Start building a requirement before changing code for it: an approved or reopened one, or a specified one that nothing holds (it approves it first). If its tests are missing, it says so: write them and run lastro verify.", input: z.object({ code, branch: z.string().optional() }) },
  lastro_verify: { description: "Prove a piece of work when it is done (while coding, run the tests directly). Without codes it verifies what changed: every requirement whose code, tests or flow changed since it last ran, verified ones a shared file pulls in included, in one run; with codes, those. Each stage runs once for all; only their own tests run; slow tests (last pass took tests.slow_seconds or more) are left out with their last pass standing unless slow is true; a named verified requirement nothing changed under is not run again unless force is true. Calls of an agent and its subagents made together or while one runs share one run. Available through the `lastro mcp` bridge.", input: z.object({ code: code.optional(), codes: z.array(code).optional(), slow: z.boolean().optional(), force: z.boolean().optional() }) },
  lastro_gate_status: { description: "What still holds a requirement (or every requirement in building) back from verified.", input: z.object({ code: code.optional() }), output: items(z.object({ code: z.string(), status: z.enum(REQUIREMENT_STATUSES), holding: z.array(z.looseObject({ kind: z.string(), blocks: z.string() })).describe("What keeps it from verified; empty when nothing does") })) },
  lastro_submit: { description: "Declare a requirement done. The answer says what is missing if its gate is red.", input: z.object({ code }) },
  lastro_pause: { description: "Record why you stop without finishing, so the stop hook lets you stop.", input: z.object({ reason: z.string().min(1) }) },
  lastro_report_incident: { description: "Record a complaint after delivery; triage it with lastro_triage once its cause is known.", input: incidentInputSchema },
  lastro_put_diagram: { description: "Draw or update a diagram of the system you build, in Mermaid: its architecture, a main flow, the data model. Keep them current when the system changes; the dev reads them in the dashboard. Same slug replaces it.", input: systemDiagramInputSchema },
  lastro_glossary: { description: "Look up domain terms and invariants.", input: z.object({ term: z.string().optional() }) },
  ...DELIVERY_TOOLS,
} as const;

export type ToolName = keyof typeof TOOLS;

/** The structured answer a tool promises, for the few whose shape is a contract. */
export const outputOf = (name: ToolName): z.ZodType | null => ("output" in TOOLS[name] ? (TOOLS[name] as { output: z.ZodType }).output : null);

export function toolList() {
  return (Object.keys(TOOLS) as ToolName[]).map((name) => {
    const output = outputOf(name);
    return {
      name,
      title: TOOL_HINTS[name].title,
      description: TOOLS[name].description,
      inputSchema: z.toJSONSchema(TOOLS[name].input, { io: "input" }),
      ...(output ? { outputSchema: z.toJSONSchema(output, { io: "output" }) } : {}),
      annotations: annotations(name),
    };
  });
}
