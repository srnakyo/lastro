import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";
import type { FileCoverage } from "../lcov";

/** Where this machine keeps the coverage it measured, per file, with the hash of the content measured. */
export const COVERAGE_MEMORY = ".lastro/.out/coverage-memory.json";

interface Remembered {
  hash: string;
  coverage: FileCoverage;
}

/** Whether the entry lists its lines one by one (DA records): then lines can be joined exactly. */
const hasLineDetail = (e: FileCoverage) => e.uncoveredLines.length > 0 || e.linesHit === e.linesFound;

function joinFunctions(a: FileCoverage, b: FileCoverage) {
  if (a.functions.length === 0 && b.functions.length === 0) return { functions: [], functionsFound: Math.max(a.functionsFound, b.functionsFound), functionsHit: Math.max(a.functionsHit, b.functionsHit) };
  const hits = new Map<string, number>();
  for (const f of [...a.functions, ...b.functions]) hits.set(f.name, Math.max(hits.get(f.name) ?? 0, f.hits));
  const functions = [...hits].map(([name, n]) => ({ name, hits: n }));
  return { functions, functionsFound: Math.max(a.functionsFound, b.functionsFound, functions.length), functionsHit: functions.filter((f) => f.hits > 0).length };
}

function joinLines(a: FileCoverage, b: FileCoverage) {
  const linesFound = Math.max(a.linesFound, b.linesFound);
  if (!hasLineDetail(a) || !hasLineDetail(b)) return { linesFound, linesHit: Math.max(a.linesHit, b.linesHit), uncoveredLines: a.linesHit >= b.linesHit ? a.uncoveredLines : b.uncoveredLines };
  // A line is still not run only if neither measurement ran it.
  const other = new Set(b.uncoveredLines);
  const uncoveredLines = a.uncoveredLines.filter((n) => other.has(n));
  return { linesFound, linesHit: linesFound - uncoveredLines.length, uncoveredLines };
}

/** Two measurements of the same file content, joined: a line or a function run in either one was run by a test. */
export function unionCoverage(a: FileCoverage, b: FileCoverage): FileCoverage {
  return { file: a.file, ...joinFunctions(a, b), ...joinLines(a, b) };
}

/**
 * The coverage earlier verifies on this machine measured, kept per file while its content stays the same. A
 * verify runs only the tests of its requirements; a file they share with other requirements keeps what the
 * other tests ran on it before, so nobody runs the whole suite to keep a shared file covered. A file whose
 * content changed is measured again from what this run ran. The memory is local (.lastro/.out): CI, from a
 * fresh checkout, measures everything again.
 */
export class CoverageMemory {
  private readonly entries: Map<string, Remembered>;

  constructor(private readonly root: string) {
    this.entries = this.load();
  }

  /** This run's report joined with what earlier runs measured on the same content; remembered for the next run. */
  merge(report: FileCoverage[]): FileCoverage[] {
    const merged = new Map<string, FileCoverage>();
    for (const entry of report) {
      const file = this.key(entry.file);
      const now = { ...entry, file };
      const hash = this.hashOf(file);
      if (!hash) {
        merged.set(file, now);
        continue;
      }
      const before = this.entries.get(file);
      const joined = before?.hash === hash ? unionCoverage(now, before.coverage) : now;
      merged.set(file, joined);
      this.entries.set(file, { hash, coverage: joined });
    }
    for (const [file, before] of [...this.entries]) {
      if (merged.has(file)) continue;
      if (this.hashOf(file) === before.hash) merged.set(file, before.coverage);
      else this.entries.delete(file);
    }
    this.save();
    return [...merged.values()];
  }

  /** A report path as a path from the repository root: reports often write absolute paths. */
  private key(file: string): string {
    const normal = file.replace(/\\/g, "/");
    const rel = isAbsolute(normal) ? relative(this.root, normal).replace(/\\/g, "/") : normal.replace(/^\.\//, "");
    return rel.startsWith("..") ? normal : rel;
  }

  private hashOf(file: string): string | null {
    const path = isAbsolute(file) ? file : join(this.root, file);
    return existsSync(path) ? `sha256:${createHash("sha256").update(readFileSync(path)).digest("hex")}` : null;
  }

  private load(): Map<string, Remembered> {
    const path = join(this.root, COVERAGE_MEMORY);
    if (!existsSync(path)) return new Map();
    try {
      return new Map(Object.entries(JSON.parse(readFileSync(path, "utf8")) as Record<string, Remembered>));
    } catch {
      return new Map();
    }
  }

  private save() {
    const path = join(this.root, COVERAGE_MEMORY);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(Object.fromEntries(this.entries)));
  }
}
