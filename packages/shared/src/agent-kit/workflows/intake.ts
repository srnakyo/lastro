import type { Workflow } from "./types";

export const intake: Workflow = {
  name: "intake",
  title: "Intake: from the requester's material to requirements",
  description: "Turn material a requester sent (brief, document, chat export, audio, call notes) into Lastro requirements with literal quotes. Use when the developer brings new or changed material from a client or product owner.",
  argument: { name: "material", description: "The file or the material to bring in" },
  body: () => `1. Make sure the material is a Lastro source. If the developer points to a file, run \`lastro intake <file>\` yourself (or they upload it in the dashboard) and use the source code it prints (\`SRC-…\`).
2. Read it with \`lastro_get_source\` anchor by anchor. Never work from memory or a summary.
3. Split it into atomic requirements: one behavior, one rule or one screen change each. For each one call \`lastro_propose_requirements\` with:
   - a **literal quote** copied from the passage and its anchor (\`@file#heading/p2\`). Lastro checks the quote; a paraphrase is rejected;
   - the requester's own examples and numbers as \`examples\` and acceptance criteria;
   - the fields the type requires (see \`lastro_context\`: \`where\`, \`data_source\`, \`period\`…).
4. Where the material is silent or ambiguous, do not fill the gap with a guess:
   - \`lastro_ask\` with \`blocks: true\` only when the answer changes what gets built and nothing in the material or the project settles it (outside the scope, a product choice);
   - \`lastro_record_decision\` (kind \`assumption\`) when a reasonable default exists, with the reason.
   - \`lastro_record_decision\` with \`madeBy: "person"\` and \`sourceRef\` when the material already carries the person's decision: never record the person's choice as your own.
5. Finish with a short list: requirements created, questions opened (and to whom), assumptions recorded. Lastro approves each requirement by itself on its first verify, once its tests are linked (see the spec and build skills).`,
};
