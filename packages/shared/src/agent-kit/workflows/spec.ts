import type { Workflow } from "./types";

export const spec: Workflow = {
  name: "spec",
  title: "Spec: ready for approval",
  description: "Complete or fix the spec of Lastro requirements so they can be approved - required fields, criteria with the requester's numbers, tests linked to criteria. Use when requirements are captured or specified and the developer wants them ready for approval.",
  body: () => `1. \`lastro_list\` with status \`captured\` and \`specified\`. For each, \`lastro_get_requirement\` shows what holds it back.
2. Fill missing fields with \`lastro_update_requirement\`, only from the source or a recorded decision. If neither has it: a reasonable default goes in \`lastro_record_decision\`; \`lastro_ask\` only for what falls outside the scope or is ambiguous.
3. Criteria: each one a script, with the requester's numbers: \`does\` (what the person or the system does), \`shows\` (what must show) and \`checks\` (where it shows: \`screen\`, \`rule\` or \`data\`, which says the test: browser, unit, integration). Link at least one test per criterion with \`lastro_link_test\` (\`file::test name\`, as the test runner reports it in JUnit), or name the test \`… (REQ-XXXXX AC-1)\` and it links itself. Write the tests with the code; they lock when the delivery is merged. \`lastro req work <code>\` suggests the missing ones, one line per criterion. Tests run in dev; a check only staging or production can do goes on the criterion with \`lastro req elsewhere <code> AC-n "…"\`.
4. Check blocking questions with \`lastro_context\`. A requirement with an open blocking question cannot be approved.
5. Lastro approves each requirement by itself on its first verify when nothing holds it: say which ones it approved and which still wait, and for what. You may also approve one by hand with \`lastro approve <code>\`. Approval locks nothing: changing an approved requirement afterwards is a revision with its reason (\`lastro req update <code> <patch> --reason "…"\`).`,
};
