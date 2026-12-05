/** The marks around the section Lastro keeps in an agent's instructions file (AGENTS.md, CLAUDE.md, GEMINI.md). */
export const GUIDANCE_START = "<!-- lastro:start -->";
export const GUIDANCE_END = "<!-- lastro:end -->";

/**
 * What every agent should know when it works in a Lastro project: the server sends it as the MCP instructions,
 * and `lastro setup` keeps it in the agent's instructions file. Short on purpose: the real context comes from
 * `lastro_context` and the session start hook.
 */
export const GUIDANCE = `This project uses Lastro: requirements with the requester's own words, a test for each acceptance criterion, and a gate that says when the work is really done.

- At the start of a session and after a compaction, call \`lastro_context\` (or run \`lastro pending\`).
- Each piece of work is a delivery (\`lastro dlv list\`, \`lastro dlv new\`): build the wave it is in and move it on with \`lastro dlv next\`.
- Write each criterion's test with the code, named after it (\`… (REQ-XXXXX AC-1)\`): it links itself on its first run.
- Don't decide silently: record it with \`lastro_record_decision\`. Ask the developer (\`lastro_ask\`) only what falls outside the scope or is ambiguous.
- Lastro does the verifying: when a piece of work is done, run \`lastro verify\` (or \`lastro_verify\`). Don't say you're done while the gate is red.
- Locked criteria and tests are not edited, and neither is the \`.lastro/\` export by hand: add tests, or unlock with your reason when the criterion itself is wrong.`;

/** The section as it goes in the file, between its marks. */
export const guidanceSection = (title = "## Lastro") => `${GUIDANCE_START}\n${title}\n\n${GUIDANCE}\n${GUIDANCE_END}`;

/**
 * The instructions file with Lastro's section in place: replaced between its marks when it is there, added at
 * the end when it is not. Everything outside the marks stays as the person wrote it.
 */
export function placeGuidance(content: string, section = guidanceSection()): string {
  const start = content.indexOf(GUIDANCE_START);
  const end = content.indexOf(GUIDANCE_END, start);
  if (start >= 0 && end > start) return content.slice(0, start) + section + content.slice(end + GUIDANCE_END.length);
  const body = content.trimEnd();
  return body ? `${body}\n\n${section}\n` : `${section}\n`;
}
