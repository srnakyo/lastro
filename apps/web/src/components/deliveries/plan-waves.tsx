import { CalendarRange } from "lucide-react";
import { useState } from "react";
import { FormDialog } from "@/components/common/form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useDeliveryAction } from "@/hooks/use-delivery-action";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { percentOf } from "./labels";
import { WaveRequirement } from "./wave-requirement";

type Plan = Pick<DeliveryDetail, "code" | "items" | "waves" | "now" | "closedAt" | "script">;

/** The waves as the plan asks them: the requirements grouped by their wave number, in order. */
function wavesOf(numbers: Record<string, string>): string[][] {
  const byWave = new Map<number, string[]>();
  for (const [code, value] of Object.entries(numbers)) {
    const n = Number.parseInt(value, 10);
    if (n > 0) byWave.set(n, [...(byWave.get(n) ?? []), code]);
  }
  return [...byWave.entries()].sort(([a], [b]) => a - b).map(([, codes]) => codes);
}

/** Gives each requirement its wave. */
function PlanDialog({ projectKey, delivery }: { projectKey: string; delivery: Plan }) {
  const { t } = useI18n();
  const { act } = useDeliveryAction(projectKey, delivery.code);
  const [numbers, setNumbers] = useState<Record<string, string>>(() => Object.fromEntries(delivery.items.map((i) => [i.code, i.wave > 0 ? String(i.wave) : "1"])));
  const waves = wavesOf(numbers);
  return (
    <FormDialog trigger={<Button size="sm" variant="outline" disabled={delivery.items.length === 0}><CalendarRange /> {t("dlv.waves.edit")}</Button>} title={t("dlv.waves.edit")} description={t("dlv.waves.edit.body")} submitLabel={t("dlv.waves.edit")} disabled={waves.length === 0} onSubmit={() => act({ action: "plan", input: { waves } })}>
      <ul className="grid max-h-[50vh] gap-2 overflow-y-auto">
        {delivery.items.map((i) => (
          <li key={i.code} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[12px] font-medium">{i.code}</p>
              <p className="truncate text-[13px] text-muted-foreground">{i.title}</p>
            </div>
            <Input type="number" min={1} max={20} className="w-20" aria-label={`${i.code}: ${t("dlv.waves.title")}`} value={numbers[i.code] ?? ""} onChange={(e) => setNumbers({ ...numbers, [i.code]: e.target.value })} />
          </li>
        ))}
      </ul>
    </FormDialog>
  );
}

/**
 * The plan in waves: each wave, when it starts, how much of it is built, its steps, and its requirements, each
 * opening to its criteria and how far they are.
 */
export function PlanWaves({ projectKey, delivery }: { projectKey: string; delivery: Plan }) {
  const { t } = useI18n();
  const unplanned = delivery.items.filter((i) => i.wave === 0);
  const itemOf = new Map(delivery.items.map((i) => [i.code, i]));
  const stepsOf = (code: string) => delivery.script.filter((s) => s.requirement === code);
  const stepCount = (n: number) => (n === 1 ? t("dlv.waves.step") : t("dlv.waves.steps", { n }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dlv.waves.title")}</CardTitle>
        {!delivery.closedAt && <PlanDialog key={delivery.items.map((i) => `${i.code}${i.wave}`).join()} projectKey={projectKey} delivery={delivery} />}
      </CardHeader>
      <div className="grid gap-4 p-5">
        {delivery.waves.length === 0 && <p className="text-[13px] text-muted-foreground">{t("dlv.waves.empty")}</p>}
        {delivery.waves.map((w) => {
          const building = delivery.now.wave === w.wave;
          return (
            <section key={w.wave} className={cn("grid gap-2 rounded-lg", building && "-mx-2 bg-primary/6 p-2 ring-1 ring-primary/30")}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <h3 className="text-[13px] font-semibold">
                  {t("dlv.waves.wave", { n: w.wave })} <span className="font-normal text-muted-foreground">· {stepCount(w.items.reduce((n, c) => n + stepsOf(c).length, 0))}</span>
                </h3>
                <span className="text-[12px] tabular-nums text-muted-foreground">{t("dlv.waves.built", { built: w.built, total: w.total })}</span>
              </div>
              <p className="text-[12px] text-muted-foreground">{w.after === null ? t("dlv.waves.first") : t("dlv.waves.after", { n: w.after })}</p>
              <Progress value={percentOf({ done: w.built, total: w.total })} tone={w.built === w.total ? "success" : "primary"} />
              <div className="grid gap-1.5">
                {w.items.map((c) => (
                  <WaveRequirement key={c} code={c} title={itemOf.get(c)?.title ?? ""} built={!!itemOf.get(c)?.built} steps={stepsOf(c)} />
                ))}
              </div>
            </section>
          );
        })}
        {unplanned.length > 0 && delivery.waves.length > 0 && (
          <p className="text-[12.5px] text-muted-foreground">
            {t("dlv.waves.unplanned")}: <span className="font-mono">{unplanned.map((i) => i.code).join(", ")}</span>
          </p>
        )}
      </div>
    </Card>
  );
}
