import type { Actor } from "@lastro/shared";
import { transaction } from "../db";
import { LastroError } from "../errors";
import { loadScope } from "../scope/project-scope";
import { loadGraph, toBlockerInput } from "../requirements/graph";
import { findRequirement } from "../requirements/service";
import { blocksStep, computeBlockers } from "./blockers";
import { approveAndLock } from "./approve";
import { recordTransition } from "./record";

export const lifecycleService = {
  /** Approves the spec (the agent or a person; a verify does it by itself). Criteria and their tests are locked from here on. */
  async approve(projectId: string, actor: Actor, code: string) {
    return transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      const target = await findRequirement(tx, projectId, code);
      const graph = await loadGraph(tx, target.id);
      const blocking = blocksStep(computeBlockers(toBlockerInput(graph), scope.config), "approved");
      if (blocking.length > 0) throw new LastroError("BLOCKED", `${code} cannot be approved yet`, blocking);
      await approveAndLock(tx, scope, graph, actor, null);
    });
  },

  /**
   * Starts building a requirement: an approved or reopened one, or a specified one that nothing holds, which it
   * approves first. What holds a specified one is said, with what to do about it.
   */
  async start(projectId: string, actor: Actor, code: string, branch: string | null) {
    return transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      let target = await findRequirement(tx, projectId, code);
      if (target.status === "specified" || target.status === "captured") {
        const graph = await loadGraph(tx, target.id);
        const blocking = blocksStep(computeBlockers(toBlockerInput(graph), scope.config), "approved");
        const holds = blocking.map((b) => `${b.kind}${b.detail ? ` ${b.detail}` : ""}`).join("; ");
        if (blocking.length) throw new LastroError("BLOCKED", `${code} is ${target.status} and cannot start yet (${holds}): write and link the tests of every criterion; \`lastro verify ${code}\` then approves and starts it`, blocking);
        await approveAndLock(tx, scope, graph, actor, "approved to start building");
        target = { ...target, status: "approved" };
      }
      await recordTransition(tx, scope, target, "building", actor, branch ? `branch ${branch}` : null);
      await tx.requirement.update({ where: { id: target.id }, data: { branch } });
    });
  },

  async drop(projectId: string, actor: Actor, code: string, reason: string) {
    if (reason.trim() === "") throw new LastroError("VALIDATION", "dropping needs a reason");
    return transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      await recordTransition(tx, scope, await findRequirement(tx, projectId, code), "dropped", actor, reason);
    });
  },

  /** The requester accepted the delivery. The reference says where (message, e-mail, signature). */
  async accept(projectId: string, actor: Actor, code: string, reference: string) {
    if (reference.trim() === "") throw new LastroError("VALIDATION", "acceptance needs a reference");
    return transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      await recordTransition(tx, scope, await findRequirement(tx, projectId, code), "accepted", actor, reference);
    });
  },
};
