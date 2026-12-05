import { Link } from "@tanstack/react-router";
import { ArrowRight, Server, X } from "lucide-react";
import { stageLabel } from "@/components/deliveries/labels";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { RunningMachine, RunningProject } from "@/hooks/running-queries";
import { useI18n } from "@/lib/i18n";
import { agoLabel } from "./ago";
import { StateDot } from "./state-dot";

/** The current delivery of a running project: its stage, how far, what it misses. */
function DeliveryNow({ project }: { project: RunningProject }) {
  const { t } = useI18n();
  const d = project.delivery;
  if (!d) return <p className="text-[12.5px] text-muted-foreground">{t("run.noDelivery")}</p>;
  return (
    <div className="grid gap-1.5">
      <p className="font-mono text-[11px] text-muted-foreground">{d.code}</p>
      <p className="line-clamp-2 text-[13.5px] font-semibold leading-snug">{d.title}</p>
      <p className="flex items-baseline justify-between gap-2 text-[12.5px]">
        <span className="font-medium text-primary">{stageLabel(t, d.stage)}{d.wave !== null ? ` · ${t("dlv.waves.wave", { n: d.wave })}` : ""}</span>
        <span className="tabular-nums text-muted-foreground">{t("dlv.overall.step", d.progress)} · {d.progress.percent}%</span>
      </p>
      <Progress value={d.progress.percent} tone={d.rejected ? "danger" : "primary"} />
      <p className={d.ready ? "text-[12px] text-success" : "text-[12px] text-muted-foreground"}>{d.ready ? t("run.delivery.ready") : t("run.delivery.missing", { n: d.missing })}</p>
    </div>
  );
}

/** The machines this project's agents are on, with their agents in use. */
function Hosts({ project, machines }: { project: RunningProject; machines: RunningMachine[] }) {
  const { t } = useI18n();
  const mine = machines.filter((m) => project.hosts.includes(m.name));
  if (mine.length === 0) return null;
  return (
    <ul className="grid gap-1 text-[12px] text-muted-foreground">
      {mine.map((m) => (
        <li key={m.name} className="flex items-center gap-1.5">
          <Server className="size-3.5 shrink-0" />
          <span className="truncate font-medium text-foreground">{m.name}</span>
          <span className="ml-auto shrink-0 tabular-nums">{t("machines.slots", { used: m.inUse, slots: m.slots })}</span>
        </li>
      ))}
    </ul>
  );
}

/** A running project opened from the dock: who works on it, its delivery now, and where to go. */
export function DockPanel({ project, machines, onClose }: { project: RunningProject; machines: RunningMachine[]; onClose: () => void }) {
  const { t } = useI18n();
  const counts = [project.running ? t("run.agents.running", { n: project.running }) : null, project.waiting ? t("run.agents.waiting", { n: project.waiting }) : null].filter(Boolean).join(" · ");
  return (
    <section className="grid w-[min(340px,calc(100vw-2rem))] gap-3 rounded-xl border bg-card p-4 shadow-xl" aria-label={project.name}>
      <header className="flex items-start gap-2">
        <StateDot state={project.state} className="mt-1.5" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">{project.name}</p>
          <p className="text-[12px] text-muted-foreground">
            {counts} · {agoLabel(t, project.lastEventAt)}
          </p>
        </div>
        <button type="button" onClick={onClose} className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={t("run.close")}>
          <X className="size-4" />
        </button>
      </header>
      <DeliveryNow project={project} />
      <Hosts project={project} machines={machines} />
      <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
        <Button asChild size="sm" variant="outline">
          <Link to="/projects/$key" params={{ key: project.key }} onClick={onClose}>{t("run.open.project")}</Link>
        </Button>
        {project.delivery && (
          <Button asChild size="sm">
            <Link to="/projects/$key/deliveries/$code" params={{ key: project.key, code: project.delivery.code }} onClick={onClose}>
              {t("run.open.delivery")} <ArrowRight />
            </Link>
          </Button>
        )}
      </div>
    </section>
  );
}
