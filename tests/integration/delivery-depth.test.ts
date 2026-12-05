import { beforeEach, describe, expect, it } from "bun:test";
import { deliveriesService, lifecycleService, runsService } from "@lastro/core";
import { resetDatabase } from "../helpers/db";
import { ANSWERS, TEST, buildToMerge, ready, report, scopeToBuild } from "../helpers/deliveries";
import { agent } from "../helpers/fixtures";

beforeEach(resetDatabase);

const APP = { local_url: "http://localhost:5173", production_url: "https://billing.example.com" };
const PR = "https://git.example.com/acme/billing/pull/12";

describe("a delivery in depth: progress, script, critics, merge and production (REQ-DPTH2)", () => {
  it("says how far the whole delivery is, when each wave starts, where each step opens and how long its tests take", async () => {
    const { project, code } = await ready({ app: APP, where: "Billing › Invoices (/invoices/annual)" });
    const p = project.id;
    let d = await deliveriesService.create(p, agent, { title: "Discount", requirements: [code] });
    d = await deliveriesService.answer(p, agent, d.code, ANSWERS[0]);
    d = await deliveriesService.answer(p, agent, d.code, ANSWERS[1]);
    expect(d.progress).toEqual({ percent: 5, step: 1, steps: 8 });

    d = await scopeToBuild(p, code);
    expect(d.progress).toEqual({ percent: 38, step: 4, steps: 8 });
    expect(d.waves).toEqual([expect.objectContaining({ wave: 1, after: null })]);
    expect(d.script[0]).toMatchObject({ open: "http://localhost:5173/invoices/annual", state: "working", durationMs: null });

    await lifecycleService.start(p, agent, code, null);
    await runsService.record(p, agent, report(code, "passed"));
    d = await deliveriesService.get(p, d.code);
    expect(d.script[0]).toMatchObject({ state: "done", durationMs: 5 });
  });

  it("holds a stage while a critic reads it or asks for changes, and says when one came back to ok", async () => {
    const { project, code } = await ready();
    const p = project.id;
    let d = await scopeToBuild(p, code);
    await lifecycleService.start(p, agent, code, null);
    await runsService.record(p, agent, report(code, "passed"));

    d = await deliveriesService.critique(p, agent, d.code, { critic: "build-critic", verdict: "running" });
    expect(d.ready).toBe(false);
    expect(d.missing).toEqual([{ key: "critic", detail: "build-critic", done: false }]);
    d = await deliveriesService.critique(p, agent, d.code, { critic: "build-critic", verdict: "changes", note: "the rule reads the wrong table" });
    await expect(deliveriesService.next(p, agent, d.code)).rejects.toMatchObject({ code: "BLOCKED" });
    d = await deliveriesService.critique(p, agent, d.code, { critic: "build-critic", verdict: "ok", note: "fixed" });
    expect(d.ready).toBe(true);
    expect(d.critiques).toEqual([expect.objectContaining({ stage: "build", critic: "build-critic", verdict: "ok", note: "fixed", returned: true })]);

    d = await deliveriesService.critique(p, agent, d.code, { critic: "scope-critic", verdict: "ok", stage: "scope" });
    expect(d.critiques.map((c) => `${c.stage} ${c.critic} ${c.returned}`)).toEqual(["build build-critic true", "scope scope-critic false"]);
    d = await deliveriesService.next(p, agent, d.code);
    expect(d.stage).toBe("local_test");
  });

  it("with a pull request, merges only at the head reviewed, clean, CI green and with a person's OK for that head", async () => {
    const { project, actor, code } = await ready();
    const p = project.id;
    let d = await buildToMerge(p, await scopeToBuild(p, code), code);

    d = await deliveriesService.pullRequest(p, agent, d.code, { url: PR, number: 12, head: "def5678", mergeable: "conflict", ci: "pending" });
    expect(d.merge.conditions.map((c) => `${c.key}:${c.done}`)).toEqual([`merge.built:true`, "merge.reviewed:true", "merge.head:false", "merge.conflict:false", "merge.ci:false", "merge.ok:false"]);
    expect(d.merge).toMatchObject({ reviewed: "abc1234", headReviewed: false, ready: false });
    await expect(deliveriesService.next(p, agent, d.code, { commit: "abc1234" })).rejects.toMatchObject({ code: "BLOCKED" });
    await expect(deliveriesService.mergeOk(p, agent, d.code, { commit: "def5678" })).rejects.toMatchObject({ code: "HUMAN_ONLY" });

    d = await deliveriesService.pullRequest(p, agent, d.code, { url: PR, number: 12, head: "abc1234def", mergeable: "clean", ci: "passed", rollback: "git revert -m 1 the merge, then redeploy" });
    await expect(deliveriesService.mergeOk(p, actor, d.code, { commit: "def5678" })).rejects.toMatchObject({ code: "CONFLICT" });
    d = await deliveriesService.mergeOk(p, actor, d.code, { commit: "abc1234def" });
    expect(d.merge).toMatchObject({ headReviewed: true, ready: true, ok: { commit: "abc1234def" }, rollback: "git revert -m 1 the merge, then redeploy" });
    expect(d.merge.commands.merge).toBe("gh pr merge 12 --merge --match-head-commit abc1234def");

    // A new head needs a new OK.
    d = await deliveriesService.pullRequest(p, agent, d.code, { url: PR, number: 12, head: "abc1234fff", mergeable: "clean", ci: "passed" });
    expect(d.merge).toMatchObject({ ok: null, ready: false });
    d = await deliveriesService.mergeOk(p, actor, d.code, { commit: "abc1234fff" });
    d = await deliveriesService.next(p, agent, d.code, { commit: "9999999", reference: PR });
    expect(d.stage).toBe("production");
    expect(d.merge.rollback).toBe("git revert -m 1 9999999");
  });

  it("shows the check in production live: where, as whom, each automated step and what is left, then the steps by hand", async () => {
    const { project, actor, code } = await ready({ app: APP });
    const p = project.id;
    let d = await buildToMerge(p, await scopeToBuild(p, code), code);
    await expect(deliveriesService.production(p, agent, d.code, { action: "start" })).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    d = await deliveriesService.next(p, agent, d.code, { commit: "abc1234", reference: PR });
    expect(d.production).toMatchObject({ url: APP.production_url, startedAt: null, running: false, auto: [{ state: "pending" }], manual: [] });

    d = await deliveriesService.production(p, agent, d.code, { action: "start", account: "qa-owner", commit: "abc1234" });
    expect(d.production).toMatchObject({ account: "qa-owner", commit: "abc1234", running: true, auto: [{ requirement: code, criterion: "AC-1", state: "running" }], progress: { done: 0, total: 1 }, etaMs: 5 });
    d = await deliveriesService.check(p, agent, d.code, { requirement: code, criterion: "AC-1", passed: true, via: TEST });
    expect(d.production).toMatchObject({ auto: [{ state: "passed", via: TEST }], progress: { done: 1, total: 1 }, etaMs: null });
    d = await deliveriesService.production(p, agent, d.code, { action: "end" });
    expect(d.production.running).toBe(false);
    expect(d.production.endedAt).not.toBeNull();

    // A run that names no step leaves every step to a person.
    d = await deliveriesService.production(p, actor, d.code, { action: "start", url: "https://staging.billing.example.com", auto: [] });
    expect(d.production).toMatchObject({ url: "https://staging.billing.example.com", auto: [], manual: [{ criterion: "AC-1", state: "passed" }] });
  });
});
