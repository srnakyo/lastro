import { describe, expect, it } from "bun:test";
import { failedTests } from "../../packages/cli/src/commands/verify-report";

const stage = (results: { ref: string; status: string; message: string | null }[]) => ({ requirement: "REQ-A", stage: "unit", condition: null, command: "x", exitCode: 1, status: "failed", durationMs: 1, output: "", env: {}, findings: [], results: results.map((r) => ({ ...r, file: r.ref.split("::")[0], name: "x", durationMs: 1 })) });

describe("the failing tests a verify prints (REQ-R3TRY)", () => {
  it("lists each failing test once, with the first line of its message, and caps the list", () => {
    const report = { stages: [stage([{ ref: "a.test::one", status: "failed", message: "\nExpected 328\nbut got 327" }, { ref: "b.test::two", status: "passed", message: null }]), stage([{ ref: "a.test::one", status: "failed", message: "again" }, { ref: "c.test::three", status: "error", message: null }])] };
    expect(failedTests(report as never)).toEqual(["  ✗ a.test::one\n      Expected 328", "  ✗ c.test::three"]);
    expect(failedTests(report as never, 1)).toEqual(["  ✗ a.test::one\n      Expected 328", "  … and 1 more (lastro run latest)"]);
  });
});
