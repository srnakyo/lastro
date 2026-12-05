interface StageProgress {
  position: string;
  progress: { done: number; total: number };
}

/**
 * How far the whole delivery is: every stage weighs the same, the ones done count whole and the current one by
 * the share of its conditions met. `step` is the stage it is on, of `steps`.
 */
export function overallProgress(stages: StageProgress[]) {
  const steps = stages.length;
  const done = stages.filter((s) => s.position === "done").length;
  const current = stages.find((s) => s.position === "current");
  const share = current && current.progress.total > 0 ? current.progress.done / current.progress.total : 0;
  const percent = steps === 0 ? 0 : Math.min(100, Math.round(((done + share) / steps) * 100));
  return { percent, step: current ? done + 1 : done, steps };
}
