import { cn } from "@/lib/utils";

export type Stage = "done" | "doing" | "specified" | "captured";

/** The colors of the four stages of the work, the same on every progress bar. */
export const STAGE_TONE: Record<Stage, string> = {
  done: "bg-success",
  doing: "bg-primary",
  specified: "bg-warning",
  captured: "bg-muted-foreground/35",
};

export const STAGES: Stage[] = ["done", "doing", "specified", "captured"];

/** One bar split by stage, in order: what is done first. An empty part leaves the track showing. */
export function StackedBar({ parts, total, className, label }: { parts: Record<Stage, number>; total: number; className?: string; label: string }) {
  return (
    <div role="img" aria-label={label} className={cn("flex h-2.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      {total > 0 &&
        STAGES.map((s) =>
          parts[s] > 0 ? <span key={s} className={cn("h-full transition-[width]", STAGE_TONE[s])} style={{ width: `${(parts[s] / total) * 100}%` }} /> : null,
        )}
    </div>
  );
}
