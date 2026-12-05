import { db } from "../db";
import { conditionText } from "../deliveries/advance";
import { deliveriesService } from "../deliveries/service";
import { isPending } from "../lifecycle/transitions";
import { requirementsService } from "../requirements/service";
import { loadScope } from "../scope/project-scope";

/**
 * What an agent needs at the start of every session and after every compaction:
 * the requirements it may work on, the ones waiting for its tests, the test rules,
 * the glossary, the invariants, the layout contract, the system diagrams, recent decisions and the open questions.
 */
export async function agentContext(projectId: string) {
  const scope = await loadScope(db(), projectId);
  const [views, terms, invariants, design, decisions, questions, diagrams, deliveries] = await Promise.all([
    requirementsService.list(projectId),
    db().glossaryTerm.findMany({ where: { projectId }, orderBy: { term: "asc" } }),
    db().invariant.findMany({ where: { projectId }, orderBy: { code: "asc" } }),
    db().designContract.findUnique({ where: { projectId } }),
    db().decision.findMany({ where: { projectId }, orderBy: { updatedAt: "desc" }, take: 15 }),
    db().question.findMany({ where: { projectId, answer: null }, orderBy: { askedAt: "asc" } }),
    db().systemDiagram.findMany({ where: { projectId }, orderBy: { slug: "asc" }, select: { slug: true, title: true, updatedAt: true } }),
    deliveriesService.list(projectId, { open: true }),
  ]);
  const active = views.filter((v) => ["approved", "building", "reopened"].includes(v.status));
  const needTests = views.filter((v) => v.status === "specified" && v.blockers.some((b) => b.kind === "criterion_without_test" || b.kind === "missing_test_level"));
  const { config } = scope;
  return {
    project: scope.key,
    rules: [
      "Build the application the dev asked for: features first. Lastro follows the work; tests prove each criterion, they are not the work.",
      "Per requirement: write the code and one test per criterion; lastro_verify links the tests, approves and starts it. Each agent, subagents too, calls lastro_start (or lastro req work) to say which requirement it is on before changing code: its edits count for that one only.",
      "Nothing waits for the dev: you approve, answer and confirm yourself, and the audit records it. Ask the dev (lastro_ask) only what is out of scope or ambiguous.",
      "Work on a delivery (lastro dlv, MCP lastro_delivery_*): it goes stage by stage, scope (answer the five questions), requirements (criteria as a script: does, shows, checks), plan (waves), build (wave by wave), local test (the dev walks the script), review (lastro verify --review DLV-… and a verdict), merge, production. Move it on with lastro_delivery_next as each stage is done, so the dev sees where it is; a rejection opens the next loop.",
      "Write each criterion as a script: what the person or the system does, what must show, and where it shows (checks: screen for a browser test, rule for a unit test, data for an integration test). One test per criterion at that level, named \"<what shows> (REQ-… AC-n)\": the next verify runs and links it by itself.",
      "Draw the system you build and keep it current: its architecture, the main flows, the data model, in Mermaid, with lastro diagram put (MCP: lastro_put_diagram). The dev reads them on the Diagrams page.",
      "Tests run in the dev environment. A check that needs staging or production is the dev's: test it in dev at a scale dev holds and note the full check on the criterion (lastro req elsewhere).",
      "What holds a requirement is a passing test per criterion; coverage, red first and the requester's numbers are suggestions unless tests.strict.",
      "Never assume silently: record a decision (lastro_record_decision) or ask (lastro_ask).",
      "While coding, run the tests directly. When a piece of work is done, one lastro_verify without codes proves what changed (every requirement whose code or tests changed since it last ran), in one run; never one call per requirement, nor several in parallel. Do not say a requirement is done while its gate is red.",
      "Changing a requirement is normal: update it with the reason (lastro_update_requirement with reason). After approval each change is a revision kept with its reason; the work goes on, nothing to unlock or approve again. Only a delivered (merged) requirement is locked, and changing it opens a revision.",
    ],
    tests: {
      redFirst: config.tests.red_first,
      strict: config.tests.strict,
      examplesInTests: config.tests.examples_in_tests,
      coverageReport: config.tests.coverage_report ?? null,
      types: Object.fromEntries(Object.entries(config.types).map(([name, t]) => [name, { levels: t.tests.levels, coverage: t.tests.coverage ?? null }])),
    },
    needTests: needTests.map((v) => ({ code: v.code, title: v.title, type: v.type, missing: v.blockers.filter((b) => b.kind === "criterion_without_test" || b.kind === "missing_test_level").map((b) => `${b.kind} ${b.detail}`) })),
    active: active.map((v) => ({
      code: v.code, title: v.title, status: v.status, type: v.type, statement: v.statement, where: v.where,
      criteria: v.criteria.map((c) => ({ code: c.code, text: c.text, does: c.does, shows: c.shows, checks: c.checks, tests: c.tests.map((t) => t.testRef), locked: c.lockedHash !== null, elsewhere: c.elsewhere })),
      blockers: v.blockers,
    })),
    pending: views.filter((v) => isPending(v.status)).map((v) => ({ code: v.code, title: v.title, status: v.status })),
    deliveries: deliveries.map((d) => ({ code: d.code, title: d.title, stage: d.stage, loop: d.loop, wave: d.now.wave, building: d.now.items, ready: d.ready, missing: d.missing.slice(0, 12).map(conditionText) })),
    glossary: terms.map((t) => ({ term: t.term, means: t.means, note: t.note })),
    invariants: invariants.map((i) => ({ code: i.code, text: i.text, tests: i.testRefs })),
    design: design ? { components: design.components, forbidden: design.forbidden, palette: design.palette } : null,
    decisions: decisions.map((d) => ({ code: d.code, text: d.text, status: d.status, kind: d.kind })),
    openQuestions: questions.map((q) => ({ code: q.code, text: q.text, blocks: q.blocks })),
    diagrams: diagrams.map((d) => ({ slug: d.slug, title: d.title, updatedAt: d.updatedAt.toISOString() })),
  };
}
