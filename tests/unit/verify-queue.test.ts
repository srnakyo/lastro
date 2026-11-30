import { describe, expect, it } from "bun:test";
import type { VerifyOutcome } from "../../packages/cli/src/commands/verify-run";
import { verifyAnswer } from "../../packages/cli/src/mcp/bridge";
import { VerifyQueue } from "../../packages/cli/src/mcp/verify-queue";

const outcome = (codes: string[]): VerifyOutcome =>
  ({
    runId: `run-${codes.join("+") || "all"}`,
    status: "passed",
    gates: Object.fromEntries(codes.map((c) => [c, { pass: true, agentCanFix: [], askDev: [] }])),
    report: { stages: codes.map((c) => ({ requirement: c, stage: "unit", condition: null, status: "passed", output: "" })) },
    unchanged: [],
    leftOut: [],
    warnings: [],
  }) as unknown as VerifyOutcome;

describe("verifies asked by several agents at once", () => {
  it("run once for every requirement asked in the same burst, then once more for those asked while it ran", async () => {
    const runs: string[][] = [];
    let release = () => {};
    const queue = new VerifyQueue(async (codes) => {
      runs.push(codes);
      if (runs.length === 1) await new Promise<void>((r) => (release = r));
      return outcome(codes);
    }, 5);
    const burst = [queue.request(["REQ-AAAA1"]), queue.request(["req-bbbb2"]), queue.request(["REQ-AAAA1", "REQ-CCCC3"])];
    await Bun.sleep(20);
    const late = [queue.request(["REQ-DDDD4"]), queue.request(["REQ-EEEE5"])];
    release();
    const answers = await Promise.all([...burst, ...late]);
    expect(runs).toEqual([["REQ-AAAA1", "REQ-BBBB2", "REQ-CCCC3"], ["REQ-DDDD4", "REQ-EEEE5"]]);
    expect(new Set(answers.map((a) => a.runId)).size).toBe(2);
  });

  it("adds what changed to the requirements named when one call names nothing, and runs each call alone when the batch fails as a whole", async () => {
    const runs: string[][] = [];
    const changed: boolean[] = [];
    const queue = new VerifyQueue(async (codes, options) => {
      runs.push(codes);
      changed.push(!!options.changed);
      if (codes.includes("REQ-TYP00")) throw new Error("REQ-TYP00 not found");
      return outcome(codes);
    }, 5);
    await Promise.all([queue.request([]), queue.request(["REQ-AAAA1"])]);
    expect(runs).toEqual([["REQ-AAAA1"]]);
    expect(changed).toEqual([true]);
    const [good, bad] = await Promise.allSettled([queue.request(["REQ-AAAA1"]), queue.request(["REQ-TYP00"])]);
    expect(good.status).toBe("fulfilled");
    expect(bad).toMatchObject({ status: "rejected", reason: new Error("REQ-TYP00 not found") });
  });

  it("answers each call with its own requirements and names the others that ran with them", () => {
    const answer = verifyAnswer(outcome(["REQ-AAAA1", "REQ-BBBB2"]), ["REQ-AAAA1"]);
    expect(Object.keys(answer.gates)).toEqual(["REQ-AAAA1"]);
    expect(answer.stages.map((s) => s.requirement)).toEqual(["REQ-AAAA1"]);
    expect(answer.verifiedTogetherWith).toEqual(["REQ-BBBB2"]);
    expect(verifyAnswer(outcome(["REQ-AAAA1"]), []).verifiedTogetherWith).toBeUndefined();
  });
});
