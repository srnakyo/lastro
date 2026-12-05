import { SCOPE_QUESTIONS } from "@lastro/shared";

export type GateState = "closed" | "asking" | "waits" | "open";

/**
 * Each scope gate's state: answered ones are closed; in scope, the first open one is in question and the ones
 * after it wait for it; past scope, a gate left open stays open.
 */
export function gateStates(answers: { question: string }[], inScope: boolean): GateState[] {
  let asked = false;
  return SCOPE_QUESTIONS.map((q) => {
    if (answers.some((a) => a.question === q)) return "closed";
    if (!inScope) return "open";
    if (asked) return "waits";
    asked = true;
    return "asking";
  });
}
