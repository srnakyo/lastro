import { describe, expect, it } from "bun:test";
import { missingOf, progressOf, rejected, stageConditions, type DeliveryState } from "@lastro/core";

type Criteria = DeliveryState["items"][number]["criteria"];

const item = (code: string, status: string, wave = 0, criteria: Criteria = [{ code: "AC-1", shows: "the line", checks: "screen" }]) => ({ code, status, wave, criteria, review: null });

const base = (over: Partial<DeliveryState> = {}): DeliveryState => ({
  stage: "scope", loop: 1, answers: [], items: [item("REQ-AAAAA", "approved", 1)], checks: [], verdict: null, critiques: [],
  merge: { pullRequest: null, reviewed: null, headReviewed: false, ok: false }, ...over,
});

describe("the stages of a delivery and what each needs (REQ-D3PV1)", () => {
  it("asks the five scope questions", () => {
    const open = stageConditions(base(), "scope");
    expect(open.map((c) => c.key)).toEqual(["scope.problem", "scope.scope", "scope.rules", "scope.trust", "scope.size"]);
    expect(progressOf(stageConditions(base({ answers: [{ question: "problem" }, { question: "size" }] }), "scope"))).toEqual({ done: 2, total: 5 });
  });

  it("asks requirements approved, with every criterion written as a script", () => {
    const loose = base({ items: [item("REQ-AAAAA", "specified", 0, [{ code: "AC-1", shows: null, checks: null }])] });
    expect(missingOf(stageConditions(loose, "requirements")).map((c) => `${c.key} ${c.detail}`)).toEqual(["requirements.script REQ-AAAAA AC-1", "requirements.approved REQ-AAAAA"]);
    expect(missingOf(stageConditions(base(), "requirements"))).toEqual([]);
    expect(missingOf(stageConditions(base({ items: [] }), "requirements")).map((c) => c.key)).toEqual(["requirements.some"]);
  });

  it("asks every requirement in a wave, then built", () => {
    expect(missingOf(stageConditions(base({ items: [item("REQ-AAAAA", "approved", 0)] }), "plan")).map((c) => c.detail)).toEqual(["REQ-AAAAA"]);
    const build = base({ items: [item("REQ-AAAAA", "verified", 1), item("REQ-BBBBB", "building", 2)] });
    expect(missingOf(stageConditions(build, "build")).map((c) => c.detail)).toEqual(["REQ-BBBBB"]);
  });

  it("asks each step of the script checked, and a failed one rejects the stage", () => {
    const checked = base({ stage: "local_test", checks: [{ stage: "local_test", requirement: "REQ-AAAAA", criterion: "AC-1", passed: true }] });
    expect(missingOf(stageConditions(checked, "local_test"))).toEqual([]);
    const failed = base({ stage: "local_test", checks: [{ stage: "local_test", requirement: "REQ-AAAAA", criterion: "AC-1", passed: false }] });
    const conditions = stageConditions(failed, "local_test");
    expect(conditions[0]).toMatchObject({ done: false, failed: true });
    expect(rejected(conditions)).toBe(true);
    // A check of the local test does not count in production.
    expect(missingOf(stageConditions(checked, "production"))).toHaveLength(1);
  });

  it("asks a passing review run of every requirement and an approving verdict; changes asked reject it", () => {
    const reviewed = base({ stage: "review", items: [{ ...item("REQ-AAAAA", "verified", 1), review: { passed: true } }], verdict: { approved: true } });
    expect(missingOf(stageConditions(reviewed, "review"))).toEqual([]);
    const changes = base({ stage: "review", items: [{ ...item("REQ-AAAAA", "verified", 1), review: { passed: true } }], verdict: { approved: false } });
    expect(rejected(stageConditions(changes, "review"))).toBe(true);
    const noRun = base({ stage: "review", items: [item("REQ-AAAAA", "verified", 1)], verdict: { approved: true } });
    expect(missingOf(stageConditions(noRun, "review")).map((c) => c.key)).toEqual(["review.run"]);
  });

  it("asks every requirement built and the review approved before the merge", () => {
    const ok = base({ stage: "merge", items: [item("REQ-AAAAA", "verified", 1)], verdict: { approved: true } });
    expect(missingOf(stageConditions(ok, "merge"))).toEqual([]);
    const reopened = base({ stage: "merge", items: [item("REQ-AAAAA", "building", 1)], verdict: { approved: true } });
    expect(missingOf(stageConditions(reopened, "merge")).map((c) => c.key)).toEqual(["merge.built"]);
  });
});
