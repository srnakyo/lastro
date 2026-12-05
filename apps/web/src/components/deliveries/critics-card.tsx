import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { formatDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { RichText } from "@/lib/rich-text";
import { CriticVerdict } from "./critic-verdict";
import { byLabel, stageLabel } from "./labels";

type Critics = Pick<DeliveryDetail, "code" | "stage" | "stages" | "critiques">;

/** The critics of this loop, stage by stage in the order of the line: who read it, what they said, why. */
export function CriticsCard({ delivery }: { delivery: Critics }) {
  const { t, lang } = useI18n();
  const stages = delivery.stages.map((s) => s.stage).filter((s) => delivery.critiques.some((c) => c.stage === s));
  return (
    <Card>
      <CardHeader className="flex-col items-start gap-1">
        <CardTitle>{t("dlv.critics.title")}</CardTitle>
        <p className="text-[12.5px] text-muted-foreground">{t("dlv.critics.lead")}</p>
      </CardHeader>
      <div className="grid gap-4 px-5 pb-5">
        {stages.length === 0 && (
          <p className="text-[12.5px] text-muted-foreground">
            <RichText text={t("dlv.critics.hint", { code: delivery.code })} />
          </p>
        )}
        {stages.map((stage) => (
          <section key={stage} className="grid gap-1">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{stageLabel(t, stage)}</h3>
            <ul className="divide-y rounded-md border">
              {delivery.critiques.filter((c) => c.stage === stage).map((c) => (
                <li key={c.critic} className="grid gap-1 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold">{c.critic}</span>
                    <CriticVerdict critique={c} />
                  </div>
                  {c.note && <p className="text-[12.5px] leading-relaxed text-muted-foreground">{c.note}</p>}
                  <p className="text-[11px] text-muted-foreground">{byLabel(t, c.actorType)} · {formatDateTime(c.at, lang)}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Card>
  );
}
