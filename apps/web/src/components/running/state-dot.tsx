import { cn } from "@/lib/utils";

/** A dot for what an agent does: pulsing green while at work, amber while it waits for the person. */
export function StateDot({ state, className }: { state: "running" | "waiting"; className?: string }) {
  const tone = state === "running" ? "bg-success" : "bg-warning";
  return (
    <span className={cn("relative inline-flex size-2.5 shrink-0", className)} aria-hidden>
      {state === "running" && <span className={cn("absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:animate-none", tone)} />}
      <span className={cn("relative inline-flex size-2.5 rounded-full", tone)} />
    </span>
  );
}
