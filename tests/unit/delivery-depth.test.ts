import { describe, expect, it } from "bun:test";
import { critiquesOf, openUrl, overallProgress, sameCommit, stageConditions, type DeliveryState } from "@lastro/core";
import { gateStates } from "../../apps/web/src/components/deliveries/gates";

const state = (over: Partial<DeliveryState> = {}): DeliveryState => ({
  stage: "merge", loop: 1, answers: [], checks: [], verdict: { approved: true }, critiques: [],
  items: [{ code: "REQ-AAAAA", status: "verified", wave: 1, criteria: [{ code: "AC-1", shows: "the line", checks: "screen" }], review: { passed: true } }],
  merge: { pullRequest: null, reviewed: "abc1234", headReviewed: false, ok: false }, ...over,
});

const stage = (s: string, position: string, done = 0, total = 0) => ({ stage: s, position, progress: { done, total } });

type Events = Parameters<typeof critiquesOf>[0];
const critique = (critic: string, verdict: string, stageName = "build", loop = 1, minute = 0) =>
  ({ kind: "critique", loop, reason: null, data: { critic, verdict, stage: stageName }, actorType: "agent", createdAt: new Date(2026, 0, 1, 10, minute) }) as unknown as Events[number];

describe("a delivery in depth, its pure rules (REQ-DPTH2)", () => {
  it("weighs every stage the same for the overall progress, the current one by its share", () => {
    expect(overallProgress([stage("scope", "current", 2, 5), stage("requirements", "upcoming"), stage("plan", "upcoming"), stage("build", "upcoming")])).toEqual({ percent: 10, step: 1, steps: 4 });
    expect(overallProgress([stage("scope", "done"), stage("requirements", "done"), stage("plan", "current", 0, 0), stage("build", "upcoming")])).toEqual({ percent: 50, step: 3, steps: 4 });
    expect(overallProgress([stage("scope", "done"), stage("build", "done")])).toEqual({ percent: 100, step: 2, steps: 2 });
  });

  it("opens a step at the address its where writes, else its path on the app, else the app's home", () => {
    expect(openUrl("http://localhost:5173", "Finance › Invoices (/invoices/annual)")).toBe("http://localhost:5173/invoices/annual");
    expect(openUrl("http://localhost:5173/app", "/settings/billing, the card form")).toBe("http://localhost:5173/settings/billing");
    expect(openUrl(null, "staging at https://staging.example.com/invoices")).toBe("https://staging.example.com/invoices");
    expect(openUrl("http://localhost:5173", "Dashboard › Requirements › detail")).toBe("http://localhost:5173");
    expect(openUrl(null, "/invoices")).toBeNull();
  });

  it("closes the scope gates in order: answered closed, the first open one asked, the rest waiting", () => {
    expect(gateStates([{ question: "problem" }], true)).toEqual(["closed", "asking", "waits", "waits", "waits"]);
    expect(gateStates([{ question: "problem" }, { question: "rules" }], true)).toEqual(["closed", "asking", "closed", "waits", "waits"]);
    expect(gateStates([{ question: "problem" }], false)).toEqual(["closed", "open", "open", "open", "open"]);
  });

  it("keeps each critic's latest verdict on a stage of this loop, and that it came back after asking for changes", () => {
    const events = [critique("a", "ok", "build", 1, 3), critique("b", "running", "build", 1, 2), critique("a", "changes", "build", 1, 1), critique("a", "changes", "scope", 1, 0), critique("a", "ok", "build", 0, 0)];
    expect(critiquesOf(events, 1).map((c) => `${c.stage} ${c.critic} ${c.verdict} ${c.returned}`)).toEqual(["scope a changes false", "build b running false", "build a ok true"]);
  });

  it("holds a stage until each of its critics says ok", () => {
    const critiques = [{ stage: "build" as const, critic: "a", verdict: "ok" }, { stage: "build" as const, critic: "b", verdict: "changes" }, { stage: "scope" as const, critic: "c", verdict: "running" }];
    expect(stageConditions(state({ stage: "build", critiques }), "build").filter((c) => c.key === "critic")).toEqual([{ key: "critic", detail: "a", done: true }, { key: "critic", detail: "b", done: false }]);
  });

  it("asks a pull request's merge for the head reviewed, no conflict, CI not red or running, and the OK", () => {
    expect(stageConditions(state(), "merge").map((c) => c.key)).toEqual(["merge.built", "merge.reviewed"]);
    const pr = { head: "abc1234ffff", mergeable: "clean", ci: "pending" };
    const held = stageConditions(state({ merge: { pullRequest: pr, reviewed: "abc1234", headReviewed: true, ok: false } }), "merge");
    expect(held.map((c) => `${c.key}:${c.done}`)).toEqual(["merge.built:true", "merge.reviewed:true", "merge.head:true", "merge.conflict:true", "merge.ci:false", "merge.ok:false"]);
    const free = stageConditions(state({ merge: { pullRequest: { ...pr, ci: "none" }, reviewed: "abc1234", headReviewed: true, ok: true } }), "merge");
    expect(free.every((c) => c.done)).toBe(true);
  });

  it("takes a short SHA and the full one as the same commit", () => {
    expect(sameCommit("abc1234", "ABC1234ffff")).toBe(true);
    expect(sameCommit("abc1234", "abc1235")).toBe(false);
    expect(sameCommit(null, "abc1234")).toBe(false);
  });
});
