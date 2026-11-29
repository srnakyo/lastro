import type { ProjectConfig } from "./config";
import { levelsCovered } from "./test-levels";

export interface SuggestionTarget {
  code: string;
  type: string;
  criteria: { code: string; tests: string[] }[];
}

/** Where tests of a level live, for the suggestion: its first path pattern. */
const whereOf = (config: ProjectConfig, level: string) => config.tests.levels[level]?.[0] ?? null;

/**
 * The tests a requirement still misses, one short line each: a criterion with no test gets the first level its
 * type asks that nothing covers yet (unit when the type asks none), with where the file goes and a name that
 * links the test by itself; a level the type asks that no test covers gets one line too.
 */
export function suggestTests(req: SuggestionTarget, config: ProjectConfig): string[] {
  const wanted = config.types[req.type]?.tests.levels ?? [];
  const covered = levelsCovered(req.criteria.flatMap((c) => c.tests), config.tests.levels);
  const open = wanted.filter((level) => !covered.has(level));
  const lines: string[] = [];
  const untested = req.criteria.filter((c) => c.tests.length === 0);
  untested.forEach((c, i) => {
    const level = open[i % Math.max(open.length, 1)] ?? wanted[0] ?? "unit";
    const where = whereOf(config, level);
    lines.push(`${c.code}: a ${level} test${where ? ` in ${where}` : ""} named "<what it checks> (${req.code} ${c.code})"`);
  });
  const levelsLeft = open.slice(untested.length);
  for (const level of levelsLeft) {
    const where = whereOf(config, level);
    lines.push(`${level}: the ${req.type} type asks for one ${level} test${where ? ` in ${where}` : ""}, named after the criterion it checks`);
  }
  return lines;
}
