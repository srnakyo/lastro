import { X } from "lucide-react";
import { stageLabel } from "@/components/deliveries/labels";
import type { RunningProject } from "@/hooks/running-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { StateDot } from "./state-dot";

interface DockTabProps {
  project: RunningProject;
  open: boolean;
  onToggle: () => void;
  onDismiss: () => void;
}

/** One project in the dock: its state, its name, and where its delivery is. Click opens it; the cross hides it. */
export function DockTab({ project, open, onToggle, onDismiss }: DockTabProps) {
  const { t } = useI18n();
  const d = project.delivery;
  return (
    <div className={cn("flex shrink-0 items-center rounded-full border bg-card/95 shadow-lg backdrop-blur transition-colors", open ? "border-primary/60 ring-1 ring-primary/40" : "hover:border-primary/40")}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-w-0 items-center gap-2 py-1.5 pl-3 pr-1.5 text-left" aria-label={`${project.name}: ${t(`run.state.${project.state}`)}`}>
        <StateDot state={project.state} />
        <span className="max-w-[140px] truncate text-[12.5px] font-semibold">{project.name}</span>
        {d && (
          <span className="hidden whitespace-nowrap text-[11.5px] tabular-nums text-muted-foreground sm:inline">
            {stageLabel(t, d.stage)} · {d.progress.percent}%
          </span>
        )}
      </button>
      <button type="button" onClick={onDismiss} className="mr-1 grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={`${t("run.dismiss")}: ${project.name}`}>
        <X className="size-3.5" />
      </button>
    </div>
  );
}
