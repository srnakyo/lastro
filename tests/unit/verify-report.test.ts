import { describe, expect, it } from "bun:test";
import { parseJunit } from "@lastro/runner";
import { failedTests } from "../../packages/cli/src/commands/verify-report";

const stage = (results: { ref: string; status: string; message: string | null }[]) => ({ requirement: "REQ-A", stage: "unit", condition: null, command: "x", exitCode: 1, status: "failed", durationMs: 1, output: "", env: {}, findings: [], results: results.map((r) => ({ ...r, file: r.ref.split("::")[0], name: "x", durationMs: 1 })) });

describe("the failing tests a verify prints (REQ-R3TRY)", () => {
  it("lists each failing test once, with its message on one line, and caps the list", () => {
    const report = { stages: [stage([{ ref: "a.test::one", status: "failed", message: "\nExpected 328\nbut got 327" }, { ref: "b.test::two", status: "passed", message: null }]), stage([{ ref: "a.test::one", status: "failed", message: "again" }, { ref: "c.test::three", status: "error", message: null }])] };
    expect(failedTests(report as never)).toEqual(["  ✗ a.test::one\n      Expected 328 · but got 327", "  ✗ c.test::three"]);
    expect(failedTests(report as never, 1)).toEqual(["  ✗ a.test::one\n      Expected 328 · but got 327", "  … and 1 more (lastro run latest)"]);
  });

  it("reads the line breaks bun writes as character references, and shows what was expected next to the assertion", () => {
    const xml = `<testsuites><testsuite name="tests/coupon.test.ts" file="tests/coupon.test.ts"><testcase name="floors the total at shipping" time="0.001"><failure type="AssertionError" message="expect(received).toBe(expected)&#10;&#10;Expected: 2000&#10;Received: 1000&#10;" /></testcase></testsuite></testsuites>`;
    const [result] = parseJunit(xml);
    expect(result?.message).toBe("expect(received).toBe(expected)\n\nExpected: 2000\nReceived: 1000\n");
    const report = { stages: [stage([{ ref: result?.ref ?? "", status: "failed", message: result?.message ?? null }])] };
    expect(failedTests(report as never)).toEqual(["  ✗ tests/coupon.test.ts::floors the total at shipping\n      expect(received).toBe(expected) · Expected: 2000 · Received: 1000"]);
  });
});
