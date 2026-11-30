import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CoverageMemory, coverageOf, parseLcov, unionCoverage } from "@lastro/runner";

/** An LCOV record for src/shared.ts with two functions and three lines, with the given hits. */
const lcov = (file: string, fn: { a: number; b: number }, lines: [number, number, number]) =>
  ["TN:", `SF:${file}`, "FN:1,a", "FN:5,b", `FNDA:${fn.a},a`, `FNDA:${fn.b},b`, "FNF:2", `FNH:${[fn.a, fn.b].filter((n) => n > 0).length}`,
    `DA:2,${lines[0]}`, `DA:6,${lines[1]}`, `DA:7,${lines[2]}`, "LF:3", `LH:${lines.filter((n) => n > 0).length}`, "end_of_record"].join("\n");

function repo() {
  const root = mkdtempSync(join(tmpdir(), "lastro-cov-"));
  mkdirSync(join(root, "src"));
  writeFileSync(join(root, "src/shared.ts"), "export function a() {}\nexport function b() {}\n");
  return root;
}

describe("coverage measured before, on the same content (REQ-C0V3R)", () => {
  it("counts a function an earlier run ran, while the file's content stays the same", () => {
    const root = repo();
    new CoverageMemory(root).merge(parseLcov(lcov("src/shared.ts", { a: 3, b: 0 }, [1, 0, 0])));
    const second = new CoverageMemory(root).merge(parseLcov(lcov(join(root, "src/shared.ts"), { a: 0, b: 2 }, [0, 4, 4])));
    const entry = coverageOf(second, "src/shared.ts");
    expect([entry?.functionsHit, entry?.functionsFound, entry?.linesHit, entry?.uncoveredLines]).toEqual([2, 2, 3, []]);
  });

  it("forgets a file's coverage once its content changes", () => {
    const root = repo();
    new CoverageMemory(root).merge(parseLcov(lcov("src/shared.ts", { a: 3, b: 0 }, [1, 0, 0])));
    writeFileSync(join(root, "src/shared.ts"), "export function a() { return 1 }\nexport function b() {}\n");
    const after = new CoverageMemory(root).merge(parseLcov(lcov("src/shared.ts", { a: 0, b: 2 }, [0, 4, 4])));
    expect(coverageOf(after, "src/shared.ts")?.functions).toEqual([{ name: "a", hits: 0 }, { name: "b", hits: 2 }]);
  });

  it("keeps a file the run did not report, while it is unchanged, and drops it once it changes", () => {
    const root = repo();
    new CoverageMemory(root).merge(parseLcov(lcov("src/shared.ts", { a: 1, b: 1 }, [1, 1, 1])));
    expect(coverageOf(new CoverageMemory(root).merge([]), "src/shared.ts")?.functionsHit).toBe(2);
    writeFileSync(join(root, "src/shared.ts"), "changed\n");
    expect(coverageOf(new CoverageMemory(root).merge([]), "src/shared.ts")).toBeUndefined();
  });

  it("joins totals only when a report lists no function names or lines", () => {
    const totals = (fh: number, lh: number) => ({ file: "x.ts", functions: [], functionsFound: 4, functionsHit: fh, linesFound: 10, linesHit: lh, uncoveredLines: [] });
    expect(unionCoverage(totals(1, 6), totals(3, 4))).toMatchObject({ functionsHit: 3, linesHit: 6 });
  });
});
