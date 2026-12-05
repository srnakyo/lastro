import { runGate } from "../commands/verify-run";
import { agentEvent, answer, type HookCtx } from "./hook-context";
import { HookState } from "./state";
import { gateKey, gatesForStop, stopDecision, stopWarning } from "./stop";

interface StopPlan {
  config: { gate?: { block_agent_stop?: boolean; max_stop_blocks?: number } };
  /** Requirements whose delivery is in review or merge: there a red gate holds the agent's stop. */
  mergeHolds?: string[];
}

/**
 * The end of the agent's turn: a red gate is said while building, and holds the stop once the requirement's
 * delivery is in review or merge (or when lastro.yml asks it to hold always).
 */
export async function stopHook(c: HookCtx) {
  const state = new HookState(c.root);
  const plan = await c.client.get<StopPlan>(`/projects/${c.project}/verify-plan`);
  // The agent is waiting for a verify it started: the gate it would read is about to change.
  if (state.verifyRunning()) return void (await agentEvent(c, "session.stop", { note: "lastro verify running" }));
  const current = state.current();
  const gate = { requirements: gatesForStop((await runGate(c.client, c.root, c.project)).requirements, current) };
  const key = gateKey(gate.requirements);
  // Told already: the same gate is not repeated every turn. Blocked once with this list, the agent saw it.
  if (state.settled(c.session) === key) return;
  // While building, a red gate is said, not held: it holds the delivery's review and merge.
  const holds = plan.config.gate?.block_agent_stop === true || (current !== null && (plan.mergeHolds ?? []).includes(current));
  if (!holds) {
    state.setSettled(c.session, key);
    const warning = stopWarning(gate.requirements);
    if (warning) answer(c.dialect.warn(warning));
    return void (await agentEvent(c, "session.stop", { note: warning ? "gate red, said while building" : null }));
  }
  if (state.lastBlocked(c.session) === key) {
    state.setSettled(c.session, key);
    state.setBlocks(c.session, 0);
    return void (await agentEvent(c, "session.stop", { note: "same gate as the last block" }));
  }
  const verdict = stopDecision(gate.requirements, state.blocks(c.session), plan.config.gate?.max_stop_blocks ?? 3, state.takePause());
  if (verdict.stop) {
    state.setBlocks(c.session, 0);
    state.setSettled(c.session, verdict.note?.startsWith("gate still red") ? key : null);
    await agentEvent(c, "session.stop", { note: verdict.note ?? null });
    return;
  }
  state.setBlocks(c.session, state.blocks(c.session) + 1);
  state.setLastBlocked(c.session, key);
  await agentEvent(c, "stop.blocked", { reason: verdict.reason });
  answer(c.dialect.block(verdict.reason));
}
