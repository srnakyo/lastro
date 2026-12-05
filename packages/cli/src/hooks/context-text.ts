interface TestRules {
  strict?: boolean;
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
  active: { code: string; title: string; status: string; type: string; statement: string; where: string | null; criteria: { code: string; text: string; does?: string | null; shows?: string | null; checks?: string | null; tests: string[]; locked: boolean; elsewhere?: string | null }[]; blockers: { kind: string; detail: string; blocks: string }[] }[];
  deliveries?: { code: string; title: string; stage: string; loop: number; wave: number | null; building: string[]; ready: boolean; missing: string[] }[];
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
  "- The work is the application the dev asked for. Lastro follows the work and proves it; it does not replace it. When the dev asks for features, build the features: do not spend the session on coverage, proofs or re-verifying other requirements.",
  "- Work goes in deliveries (`lastro dlv`): scope → requirements → plan in waves → build → local test → review → merge → production, loop after loop. Keep the delivery where the work is (`lastro dlv next DLV-…` when a stage is done; `lastro dlv show DLV-…` says what is missing): the dev follows it on the panel.",
  "- Changing a requirement is part of the work: `lastro req update REQ-… <patch> --reason \"…\"` (or lastro_update_requirement with reason). After approval it is a revision with its reason; nothing to unlock or approve again. Only what was merged is locked.",
  "- Each criterion is a script: does (what the person or the system does), shows (what must show), checks (where: screen → a browser test, rule → a unit test, data → an integration test). That says the test to write.",
  "- Per requirement: write the code and one test per criterion, at the level its checks says, named after it (`TestX_REQXXXXX_AC1` or `… (REQ-XXXXX AC-1)`: it links itself). While coding, run its tests directly (`go test -run`, `vitest <file>`, `bun test <file>`): seconds, not a verify. The first verify links the tests, approves and starts it. Each agent, subagents too, says which requirement it is on (`lastro req work REQ-…` or lastro_start) before changing code: its edits count for that one only.",
  "- What holds a requirement: every criterion has a test that passes. Coverage of the touched files, red first and the requester's numbers are suggestions unless lastro.yml sets tests.strict; read them, act on them when cheap, never let them stop the feature.",
  "- When a piece of work is done, prove it with one `lastro verify` and no code (lastro_verify without codes): it takes every requirement whose code or tests changed since it last ran, the verified ones a shared file pulls in included, and runs only their tests, once. Never one verify per requirement, nor verifies in parallel. \"not run\" or \"stale evidence\" is code that changed: the next verify of what changed covers it.",
  "- Nothing waits for the dev: approve, answer and confirm yourself when the work needs it, and record what you decided (lastro decide). Ask the dev (lastro_ask) only what is out of scope or ambiguous.",
  "- Tests run in dev. A check that only holds elsewhere (production load, staging data): test it in dev at a scale dev holds and note the full check with `lastro req elsewhere REQ-X AC-n \"<the check>\"`.",
  "- Say what you work on with `lastro req work <REQ>` (it lists the tests still missing: which, where, named how). A red gate does not stop you while you build: it holds the delivery's review and merge, and a push to main. The tests of a delivered requirement are sealed on their own lines: add tests, do not rewrite those lines.",
  "- Draw the system as it grows: architecture, main flows, data model, with `lastro diagram put`.",
].join("\n");

/** What the tests must be: per type, the levels and the coverage; for all, red first and the requester's numbers. */
function testRulesText(rules: TestRules): string {
  const lines = Object.entries(rules.types)
    .filter(([, t]) => t.levels.length || t.coverage)
    .map(([type, t]) => {
      const coverage = t.coverage ? [t.coverage.functions !== undefined ? `functions ≥ ${t.coverage.functions}%` : "", t.coverage.lines !== undefined ? `lines ≥ ${t.coverage.lines}%` : ""].filter(Boolean).join(", ") : "";
      return `- ${type}: ${t.levels.length ? `tests at ${t.levels.join(", ")}` : "no level required"}${coverage ? `; coverage of the touched files: ${coverage}` : ""}`;
    });
  const held = rules.strict ? "" : " (suggested: it holds nothing)";
  return [
    rules.strict ? "## Test rules (strict: each one holds the gate)" : "## Test rules (only a passing test per criterion holds; the rest are suggestions)",
    rules.redFirst ? `- Red first: a test seen failing before its code proves more${held}.` : "",
    rules.examplesInTests ? `- Every number in a requester example appears in a test of its requirement${held}.` : "",
    rules.coverageReport ? `- Coverage is read from ${rules.coverageReport} (LCOV) after the stages run.` : "",
    ...lines.map((l) => (rules.strict ? l : `${l}${held}`)),
  ].filter(Boolean).join("\n");
}

/** One delivery: where it is, what is being built, what its stage still misses. */
function deliveryLine(d: NonNullable<AgentContext["deliveries"]>[number]): string {
  const building = d.stage === "build" && d.wave ? `; wave ${d.wave}: ${d.building.join(", ")}` : "";
  const state = d.ready ? `${d.stage} is done: lastro dlv next ${d.code}` : `missing: ${d.missing.join("; ")}`;
  return `- ${d.code} (${d.stage}, loop ${d.loop}): ${d.title}${building}. ${state}`;
}

/** The project context as Markdown for the agent: what to work on and the rules it must keep. */
export function contextText(ctx: AgentContext): string {
  const parts = [
    `# Lastro: project ${ctx.project}`,
    TOOLBOX,
    ctx.rules.map((r) => `- ${r}`).join("\n"),
    ctx.tests ? testRulesText(ctx.tests) : "",
    ctx.deliveries?.length ? `## Deliveries in progress\n${ctx.deliveries.map(deliveryLine).join("\n")}` : "",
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
              ...r.criteria.map((c) => `- ${c.code}${c.locked ? " [delivered, locked]" : ""}${c.checks ? ` (${c.checks})` : ""}: ${c.does && c.shows ? `do: ${c.does} → shows: ${c.shows}` : c.text}${c.tests.length ? ` (tests: ${c.tests.join(", ")})` : " (no test yet)"}${c.elsewhere ? ` [outside dev, the dev's: ${c.elsewhere}]` : ""}`),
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
