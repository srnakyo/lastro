import { useQuery } from "@tanstack/react-query";
import { Server } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { runningQuery, type RunningMachine } from "@/hooks/running-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { agoLabel } from "./ago";

const gb = (mb: number) => (mb / 1024).toFixed(1);

/** The agent slots of a machine, one mark each: filled while an agent runs on it. */
function Slots({ machine }: { machine: RunningMachine }) {
  const shown = Math.min(machine.slots, 16);
  return (
    <span className="flex flex-wrap gap-1" aria-hidden>
      {Array.from({ length: shown }, (_, i) => (
        <span key={i} className={cn("size-2.5 rounded-sm", i < machine.inUse ? "bg-primary" : "bg-muted ring-1 ring-border ring-inset")} />
      ))}
    </span>
  );
}

function MachineRow({ machine }: { machine: RunningMachine }) {
  const { t } = useI18n();
  const used = machine.memoryMb - machine.freeMb;
  const memory = machine.memoryMb ? Math.round((used / machine.memoryMb) * 100) : 0;
  const free = Math.max(0, machine.slots - machine.inUse);
  return (
    <li className="grid gap-2 py-3">
      <div className="flex items-center gap-2">
        <Server className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{machine.name}</span>
        <span className="text-[11.5px] text-muted-foreground">{t("machines.seen", { when: agoLabel(t, machine.seenAt) })}</span>
      </div>
      <div className="flex items-center justify-between gap-3 text-[12px]">
        <Slots machine={machine} />
        <span className="tabular-nums text-muted-foreground">
          {t("machines.slots", { used: machine.inUse, slots: machine.slots })} · {free > 0 ? t("machines.free", { n: free }) : t("machines.full")}
        </span>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 text-[12px]">
        <dt className="text-muted-foreground">{t("machines.memory")}</dt>
        <dd><Progress value={memory} tone={memory > 90 ? "danger" : memory > 75 ? "warning" : "primary"} /></dd>
        <dd className="tabular-nums text-muted-foreground">{t("machines.memory.value", { used: gb(used), total: gb(machine.memoryMb) })}</dd>
        <dt className="text-muted-foreground">{t("machines.load")}</dt>
        <dd><Progress value={Math.min(100, Math.round((machine.load / machine.cpus) * 100))} tone={machine.load > machine.cpus ? "danger" : "primary"} /></dd>
        <dd className="tabular-nums text-muted-foreground">{t("machines.load.value", { load: machine.load.toFixed(2), cpus: machine.cpus })}</dd>
      </dl>
    </li>
  );
}

/** The machines where the workspace's agents run: their slots in use and free, their memory and load. */
export function MachinesCard() {
  const { t } = useI18n();
  const { data } = useQuery(runningQuery());
  const machines = data?.machines ?? [];
  return (
    <Card>
      <CardHeader className="flex-col items-start gap-1">
        <CardTitle>{t("machines.title")}</CardTitle>
        <p className="text-[12.5px] text-muted-foreground">{t("machines.lead")}</p>
      </CardHeader>
      {machines.length === 0 ? (
        <p className="px-5 pb-4 text-[12.5px] text-muted-foreground">{t("machines.empty")}</p>
      ) : (
        <ul className="divide-y px-5 pb-2">
          {machines.map((m) => (
            <MachineRow key={m.name} machine={m} />
          ))}
        </ul>
      )}
    </Card>
  );
}
