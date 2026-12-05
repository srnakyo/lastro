import { Check, Circle, ExternalLink, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { formatDateTime, formatDuration } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { RichText } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

type Production = DeliveryDetail["production"];
type LiveStep = Production["auto"][number];

const ICON = { passed: Check, failed: X, running: Loader2, pending: Circle } as const;
const TONE = { passed: "text-success", failed: "text-destructive", running: "text-primary", pending: "text-muted-foreground" } as const;

/** One step live: PASSED, FAILED, RUNNING or PENDING, with the criterion and what must show. */
function LiveLine({ step, words }: { step: LiveStep; words: boolean }) {
  const { t } = useI18n();
  const Icon = ICON[step.state];
  return (
    <li className="flex items-start gap-2.5 py-2 text-[12.5px]">
      <Icon className={cn("mt-0.5 size-3.5 shrink-0", TONE[step.state], step.state === "running" && "animate-spin motion-reduce:animate-none")} strokeWidth={step.state === "pending" ? 2 : 3} />
      <div className="min-w-0 flex-1">
        <p>
          <span className="font-mono text-[11.5px] font-semibold">{step.requirement} {step.criterion}</span> <span className="text-muted-foreground">{step.shows ?? step.text}</span>
        </p>
        {step.note && <p className={cn("text-[12px]", step.state === "failed" ? "text-destructive" : "text-muted-foreground")}>{step.note}</p>}
      </div>
      {words && <span className={cn("shrink-0 text-[11px] font-bold uppercase tracking-wide", TONE[step.state])}>{t(`dlv.live.${step.state}`)}</span>}
    </li>
  );
}

/** Where the check runs: the address with ENTER, the test account, the commit, and whether it runs now. */
function Where({ code, production }: { code: string; production: Production }) {
  const { t, lang } = useI18n();
  return (
    <div className="grid gap-2">
      {production.url ? (
        <div className="flex flex-wrap items-center gap-2">
          <a href={production.url} target="_blank" rel="noreferrer" className="min-w-0 truncate font-mono text-[12.5px] font-semibold hover:text-primary">{production.url}</a>
          <Button asChild size="sm" className="ml-auto">
            <a href={production.url} target="_blank" rel="noreferrer">{t("dlv.prod.enter")} <ExternalLink /></a>
          </Button>
        </div>
      ) : (
        <p className="text-[12.5px] text-muted-foreground">{t("dlv.prod.noUrl")}</p>
      )}
      <p className="flex flex-wrap gap-x-3 text-[12px] text-muted-foreground">
        {production.account && <span>{t("dlv.prod.account", { name: production.account })}</span>}
        {production.commit && <span className="font-mono">{t("dlv.prod.commit", { sha: production.commit.slice(0, 7) })}</span>}
        {production.startedAt ? (
          <span>{production.running ? t("dlv.prod.running", { when: formatDateTime(production.startedAt, lang) }) : t("dlv.prod.ended", { when: formatDateTime(production.endedAt ?? production.startedAt, lang) })}</span>
        ) : (
          <RichText text={t("dlv.prod.idle", { code })} />
        )}
      </p>
    </div>
  );
}

/** The check in production as it runs: the automated steps live with what is left, then the steps a person walks. */
export function ProductionCard({ delivery }: { delivery: Pick<DeliveryDetail, "code" | "production"> }) {
  const { t } = useI18n();
  const p = delivery.production;
  const pct = p.progress.total ? Math.round((p.progress.done / p.progress.total) * 100) : 0;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dlv.prod.title")}</CardTitle>
      </CardHeader>
      <div className="grid gap-5 p-5">
        <Where code={delivery.code} production={p} />
        <section className="grid gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("dlv.prod.auto", p.progress)}</h3>
            {p.running && p.etaMs !== null && <span className="text-[12px] tabular-nums text-muted-foreground">{t("dlv.prod.eta", { time: formatDuration(p.etaMs) })}</span>}
          </div>
          <Progress value={pct} tone={p.auto.some((s) => s.state === "failed") ? "danger" : pct === 100 ? "success" : "primary"} />
          {p.auto.length === 0 ? <p className="text-[12.5px] text-muted-foreground">{t("dlv.prod.empty.auto")}</p> : <ul className="divide-y">{p.auto.map((s) => <LiveLine key={`${s.requirement}-${s.criterion}`} step={s} words />)}</ul>}
        </section>
        <section className="grid gap-1">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("dlv.prod.manual")}</h3>
          {p.manual.length === 0 ? <p className="text-[12.5px] text-muted-foreground">{t("dlv.prod.empty.manual")}</p> : <ul className="divide-y">{p.manual.map((s) => <LiveLine key={`${s.requirement}-${s.criterion}`} step={s} words={false} />)}</ul>}
        </section>
      </div>
    </Card>
  );
}
