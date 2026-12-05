import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { RichText } from "@/lib/rich-text";

interface Criterion {
  code: string;
  text: string;
  does?: string | null;
  shows?: string | null;
  checks?: string | null;
  lockedHash: string | null;
  preexistingDecision?: string | null;
  elsewhere?: string | null;
  tests: { testRef: string }[];
}

/** The criterion as a script (what to do, what must show) or, before it is one, its text. */
function CriterionText({ c }: { c: Criterion }) {
  const { t } = useI18n();
  if (!c.does || !c.shows)
    return (
      <p className="max-w-[80ch] leading-relaxed">
        <RichText text={c.text} />
      </p>
    );
  return (
    <dl className="grid max-w-[80ch] gap-1 leading-relaxed sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-3">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:pt-1">{t("dlv.script.does")}</dt>
      <dd>{c.does}</dd>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary sm:pt-1">{t("dlv.script.shows")}</dt>
      <dd className="font-medium">{c.shows}</dd>
    </dl>
  );
}

/** The acceptance criteria: each as its script, where it shows, its tests, and whether its delivery locked it. */
export function CriteriaList({ criteria }: { criteria: Criterion[] }) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("req.detail.criteria")}</CardTitle>
      </CardHeader>
      <ol className="divide-y">
        {criteria.map((c) => (
          <li key={c.code} className="grid gap-1.5 px-5 py-3.5 md:grid-cols-[64px_1fr]">
            <span className="font-mono text-[12px] text-muted-foreground">{c.code}</span>
            <div>
              <CriterionText c={c} />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {c.checks && <Badge tone="info">{t(`dlv.script.check.${c.checks}` as MessageKey)}</Badge>}
                {!c.checks && <Badge tone="warning">{t("req.detail.noChecks")}</Badge>}
                {c.lockedHash && (
                  <Badge tone="primary">
                    <Lock className="size-3" /> {t("req.detail.locked")}
                  </Badge>
                )}
                {c.preexistingDecision && (
                  <Badge tone="warning" title={t("req.detail.preexisting.help")}>
                    {t("req.detail.preexisting", { decision: c.preexistingDecision })}
                  </Badge>
                )}
                {c.tests.length === 0 ? <Badge tone="danger">{t("req.detail.noTest")}</Badge> : c.tests.map((test) => <code key={test.testRef} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11.5px]">{test.testRef}</code>)}
              </div>
              {c.elsewhere && (
                <p className="mt-2 max-w-[80ch] text-[12.5px] text-muted-foreground" title={t("req.detail.elsewhere.help")}>
                  <span className="font-medium text-foreground">{t("req.detail.elsewhere")}:</span> {c.elsewhere}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
