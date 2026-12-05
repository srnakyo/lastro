import type { ProjectConfig } from "./config";
import type { CriterionCheck } from "./enums";
import { levelsCovered, testLevel } from "./test-levels";

export interface SuggestionCriterion {
  code: string;
  tests: string[];
  does?: string | null;
  shows?: string | null;
  checks?: CriterionCheck | string | null;
}

export interface SuggestionTarget {
  code: string;
  type: string;
  criteria: SuggestionCriterion[];
}

/** A test a criterion (or the type, for criteria that do not say where they show) still misses. */
export interface MissingTest {
  criterion: string | null;
  level: string;
  /** Whether the criterion already has tests, only none at this level. */
  hasTests: boolean;
}

const CHECK_WORD: Record<string, string> = { screen: "a browser test", rule: "a unit test", data: "an integration test" };

/** Where tests of a level live, for the suggestion: its first path pattern. */
const whereOf = (config: ProjectConfig, level: string) => config.tests.levels[level]?.[0] ?? null;

/** The level that proves a criterion, from where it shows; null when it does not say. */
export function levelOfCheck(config: ProjectConfig, check: string | null | undefined): string | null {
  if (!check) return null;
  return (config.tests.by_check as Record<string, string>)[check] ?? null;
}

/**
 * The tests a requirement misses. A criterion that says where it shows needs a test at that level among its own
 * tests. Criteria that do not say fall back to the levels the type asks (legacy), shared among them.
 */
export function missingTests(req: SuggestionTarget, config: ProjectConfig): MissingTest[] {
  const out: MissingTest[] = [];
  for (const c of req.criteria) {
    const level = levelOfCheck(config, c.checks);
    if (level && !c.tests.some((t) => testLevel(t, config.tests.levels) === level)) out.push({ criterion: c.code, level, hasTests: c.tests.length > 0 });
  }
  const loose = req.criteria.filter((c) => !levelOfCheck(config, c.checks));
  if (loose.length === 0) return out;
  const wanted = config.types[req.type]?.tests.levels ?? [];
  const covered = levelsCovered(loose.flatMap((c) => c.tests), config.tests.levels);
  const open = wanted.filter((level) => !covered.has(level));
  const untested = loose.filter((c) => c.tests.length === 0);
  untested.forEach((c, i) => out.push({ criterion: c.code, level: open[i % Math.max(open.length, 1)] ?? wanted[0] ?? "unit", hasTests: false }));
  for (const level of open.slice(untested.length)) out.push({ criterion: null, level, hasTests: false });
  return out;
}

/** The name a test gets so the first verify links it by itself: what must show, then the requirement and criterion. */
export const testNameFor = (req: string, c: SuggestionCriterion) => `${c.shows ?? "<what it checks>"} (${req} ${c.code})`;

/**
 * The tests a requirement still misses, one short line each: which test (the level, from where the criterion
 * shows), where its file goes, the name that links it by itself, and the script it follows (do this, expect that).
 */
export function suggestTests(req: SuggestionTarget, config: ProjectConfig): string[] {
  const byCode = new Map(req.criteria.map((c) => [c.code, c]));
  return missingTests(req, config).map((m) => {
    const where = whereOf(config, m.level);
    const at = where ? ` in ${where}` : "";
    if (!m.criterion) return `${m.level}: the ${req.type} type asks for one ${m.level} test${at}, named after the criterion it checks`;
    const c = byCode.get(m.criterion) as SuggestionCriterion;
    const kind = (c.checks && CHECK_WORD[c.checks]) ?? `a ${m.level} test`;
    const script = c.does && c.shows ? `: do "${c.does}", expect "${c.shows}"` : "";
    const already = m.hasTests ? ` (its tests are not ${m.level} tests)` : "";
    const say = c.checks ? "" : " (say where it shows: checks screen, rule or data)";
    return `${c.code}${c.checks ? ` (${c.checks})` : ""}: ${kind}${at} named "${testNameFor(req.code, c)}"${script}${already}${say}`;
  });
}
