import type { LoadedDelivery } from "./load";
import { productionRunOf } from "./production";
import type { ScriptStep } from "./script";

export type LiveState = "passed" | "failed" | "running" | "pending";

const stateOfCheck = (step: ScriptStep): LiveState | null => (step.production ? (step.production.passed ? "passed" : "failed") : null);

/** The automated steps as they go: checked ones by their check; while the run is on, the first unchecked one runs. */
function liveSteps(auto: ScriptStep[], running: boolean) {
  let first = true;
  return auto.map((step) => {
    const checked = stateOfCheck(step);
    if (checked) return { step, state: checked };
    const state: LiveState = running && first ? "running" : "pending";
    first = false;
    return { step, state };
  });
}

const shape = ({ step, state }: { step: ScriptStep; state: LiveState }) => ({ requirement: step.requirement, criterion: step.criterion, text: step.text, shows: step.shows, via: step.production?.via ?? null, note: step.production?.note ?? null, durationMs: step.durationMs, state });

/**
 * The check in production of this loop: where (the run's address, else the project's), as which test account,
 * the automated steps live (passed, running, pending) with what is left of them, and the steps a person walks.
 */
export function productionView(loaded: LoadedDelivery, script: ScriptStep[]) {
  const run = productionRunOf(loaded.events, loaded.delivery.loop);
  const isAuto = (s: ScriptStep) => (run?.auto ? run.auto.some((a) => a.requirement === s.requirement && a.criterion === s.criterion) : s.tests.length > 0);
  const running = !!run && !run.endedAt;
  const auto = liveSteps(script.filter(isAuto), running).map(shape);
  const manual = script.filter((s) => !isAuto(s)).map((s) => shape({ step: s, state: stateOfCheck(s) ?? "pending" }));
  const left = auto.filter((s) => s.state === "running" || s.state === "pending");
  const known = left.map((s) => s.durationMs).filter((d): d is number => d !== null);
  return {
    url: run?.url ?? loaded.app.productionUrl,
    account: run?.account ?? null,
    commit: run?.commit ?? null,
    startedAt: run?.startedAt ?? null,
    endedAt: run?.endedAt ?? null,
    running,
    auto,
    manual,
    progress: { done: auto.filter((s) => s.state === "passed" || s.state === "failed").length, total: auto.length },
    /** What is left of the automated steps, by how long their tests took the last time; null when none ran before. */
    etaMs: known.length ? known.reduce((a, b) => a + b, 0) : null,
  };
}
