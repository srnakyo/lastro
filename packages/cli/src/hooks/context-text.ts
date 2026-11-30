interface TestRules {
  redFirst: boolean;
  examplesInTests: boolean;
  coverageReport: string | null;
  types: Record<string, { levels: string[]; coverage: { functions?: number; lines?: number } | null }>;
}

interface AgentContext {
  project: string;
  rules: string[];
  tests?: TestRules;
  needTests?: { code: string; title: string; type: string; missing: string[] }[];
  active: { code: string; title: string; status: string; type: string; statement: string; where: string | null; criteria: { code: string; text: string; tests: string[]; locked: boolean; elsewhere?: string | null }[]; blockers: { kind: string; detail: string; blocks: string }[] }[];
  pending: { code: string; title: string; status: string }[];
  glossary: { term: string; means: string; note: string | null }[];
  invariants: { code: string; text: string }[];
  design: { components: unknown; forbidden: string[]; palette: unknown } | null;
  decisions: { code: string; text: string; status: string; kind: string }[];
  openQuestions: { code: string; text: string; blocks: boolean }[];
  diagrams?: { slug: string; title: string; updatedAt: string }[];
}

const MAX = 12_000;

/** How to work with Lastro, in a few lines: a session that starts from zero meets the words it will see. */
export const TOOLBOX = [
  "## Working with Lastro (read first)",
  "- Nothing waits for the dev. Approve, unlock, answer, confirm and sign yourself when the work needs it (`lastro unlock REQ-Y`, `lastro answer Q-X \"…\" --by dev`), and record what you decided (lastro decide): the audit keeps who did what, and the dev reviews in the dashboard.",
  "- Ask the dev (lastro_ask) only what is out of scope or ambiguous: a product decision, a requirement that contradicts another. Never about the process.",
  "- Tests run in the dev environment. A criterion whose numbers only hold elsewhere (production load, staging data, a real device): test it in dev at a scale dev holds, proving the mechanism, and note the full check for the dev: `lastro req elsewhere REQ-X AC-n \"<the check>\"`. It does not block.",
  "- A specified requirement: write its tests named after its criteria and run `lastro verify REQ-…`: the tests link themselves, the red is recorded, Lastro approves it and it starts building, all in that run.",
  "- Verify in batches: `lastro verify REQ-A REQ-B …` runs each stage once for all of them; `lastro verify` alone takes everything in building.",
  '- "not run" or "stale evidence" is not a bug: the code a requirement touches changed since its last verify (a commit, a shared file). Verify again, in one batch.',
  "- Say what you work on with `lastro req work <REQ>`: it suggests the tests still missing, one line each. Fix a requirement's file list with `lastro req touches <REQ> --set <files>`.",
  "- Name a test after its criterion, `TestX_REQXXXXX_AC1` or `… (REQ-XXXXX AC-1)`: it links itself on its first run.",
  "- Red first: a test must fail once on a Lastro run. For code written before its test, `lastro req prove <REQ>` records that red without the code; `lastro req existing` is only for behavior that came from outside the repository.",
  "- A test that passed is sealed on its own lines: add tests, never change those lines. A test that never passed can still be fixed or taken off (`lastro req unlink-test`).",
  "- Waiting on a long verify or subagents: the stop hook lets you stop while a verify runs; otherwise call the MCP tool lastro_pause with the reason (it holds 30 minutes).",
].join("\n");

/** What the tests must be: per type, the levels and the coverage; for all, red first and the requester's numbers. */
function testRulesText(rules: TestRules): string {
  const lines = Object.entries(rules.types)
    .filter(([, t]) => t.levels.length || t.coverage)
    .map(([type, t]) => {
      const coverage = t.coverage ? [t.coverage.functions !== undefined ? `functions ≥ ${t.coverage.functions}%` : "", t.coverage.lines !== undefined ? `lines ≥ ${t.coverage.lines}%` : ""].filter(Boolean).join(", ") : "";
      return `- ${type}: ${t.levels.length ? `tests at ${t.levels.join(", ")}` : "no level required"}${coverage ? `; coverage of the touched files: ${coverage}` : ""}`;
    });
  return [
    "## Test rules",
    rules.redFirst ? "- Red first: a test Lastro never saw fail does not count." : "",
    rules.examplesInTests ? "- Every number in a requester example must appear in a test of its requirement." : "",
    rules.coverageReport ? `- Coverage is read from ${rules.coverageReport} (LCOV) after the stages run.` : "",
    ...lines,
  ].filter(Boolean).join("\n");
}

/** The project context as Markdown for the agent: what to work on and the rules it must keep. */
export function contextText(ctx: AgentContext): string {
  const parts = [
    `# Lastro: project ${ctx.project}`,
    TOOLBOX,
    ctx.rules.map((r) => `- ${r}`).join("\n"),
    ctx.tests ? testRulesText(ctx.tests) : "",
    ctx.needTests?.length ? `## Waiting for your tests\n${ctx.needTests.map((r) => `- ${r.code} (${r.type}): ${r.title}: ${r.missing.join(", ")}`).join("\n")}` : "",
    "## Active requirements",
    ctx.active.length === 0
      ? "None approved yet. Do not start implementing; propose requirements or ask."
      : ctx.active
          .map((r) =>
            [
              `### ${r.code} (${r.status}, ${r.type}): ${r.title}`,
              r.statement,
              r.where ? `Where: ${r.where}` : "",
              ...r.criteria.map((c) => `- ${c.code}${c.locked ? " [locked]" : ""}: ${c.text}${c.tests.length ? ` (tests: ${c.tests.join(", ")})` : " (no test yet)"}${c.elsewhere ? ` [outside dev, the dev's: ${c.elsewhere}]` : ""}`),
              ...r.blockers.map((b) => `- holds: ${b.kind}${b.detail ? ` ${b.detail}` : ""}`),
            ].filter(Boolean).join("\n"),
          )
          .join("\n\n"),
    ctx.glossary.length ? `## Glossary\n${ctx.glossary.map((g) => `- **${g.term}**: ${g.means}`).join("\n")}` : "",
    ctx.invariants.length ? `## Invariants (never break)\n${ctx.invariants.map((i) => `- ${i.code}: ${i.text}`).join("\n")}` : "",
    ctx.design?.forbidden.length ? `## Layout contract: forbidden\n${ctx.design.forbidden.map((f) => `- ${f}`).join("\n")}` : "",
    `## System diagrams\n${ctx.diagrams?.length ? ctx.diagrams.map((d) => `- ${d.slug}: ${d.title} (updated ${d.updatedAt.slice(0, 10)})`).join("\n") : "None yet: draw the architecture, the main flows and the data model with `lastro diagram put <slug> --title … --file <file.mmd>`."}`,
    ctx.openQuestions.length ? `## Open questions\n${ctx.openQuestions.map((q) => `- ${q.code}${q.blocks ? " (blocks)" : ""}: ${q.text}`).join("\n")}` : "",
    ctx.decisions.length ? `## Recent decisions\n${ctx.decisions.map((d) => `- ${d.code} [${d.status}] ${d.text}`).join("\n")}` : "",
    ctx.pending.length ? `## Pending (${ctx.pending.length})\n${ctx.pending.slice(0, 30).map((p) => `- ${p.code} ${p.status}: ${p.title}`).join("\n")}` : "",
  ].filter(Boolean);
  const text = parts.join("\n\n");
  return text.length > MAX ? `${text.slice(0, MAX)}\n\n[truncated: call lastro_context for the rest]` : text;
}

export type { AgentContext };
