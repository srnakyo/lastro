import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { DeliveryDetail, ScriptStep } from "@/hooks/delivery-queries";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { CriterionState } from "./criterion-state";
import { CheckButtons, CheckResult } from "./script-check";
import { ScriptGroupHead } from "./script-group-head";

/** The stage whose checks a person marks now, if any. */
const checking = (stage: string) => (stage === "local_test" || stage === "production" ? stage : null);

/** What to do and what must show; a criterion not written as a script yet shows its text. */
function StepText({ step }: { step: ScriptStep }) {
  const { t } = useI18n();
  if (!step.does || !step.shows) return <p className="text-[13px] leading-relaxed text-muted-foreground">{t("dlv.script.noScript", { text: step.text })}</p>;
  return (
    <dl className="grid gap-1.5 text-[13.5px] leading-relaxed sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-3">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:pt-0.5">{t("dlv.script.does")}</dt>
      <dd>{step.does}</dd>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary sm:pt-0.5">{t("dlv.script.shows")}</dt>
      <dd className="font-medium">{step.shows}</dd>
    </dl>
  );
}

/** One step of the script: the criterion, where it shows, its tests, and its checks local and in production. */
function StepRow({ projectKey, code, step, stage }: { projectKey: string; code: string; step: ScriptStep; stage: string }) {
  const { t } = useI18n();
  const now = checking(stage);
  return (
    <li className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_220px]">
      <div className="grid min-w-0 gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <CriterionState state={step.state} />
          <span className="font-mono text-[12px] font-semibold">{step.criterion}</span>
          {step.checks && <Badge tone="info">{t(`dlv.script.check.${step.checks}` as MessageKey)}</Badge>}
          <span className="text-[11.5px] text-muted-foreground">{step.tests.length === 0 ? t("dlv.script.noTest") : step.tests.length === 1 ? t("dlv.script.test") : t("dlv.script.tests", { n: step.tests.length })}</span>
        </div>
        <StepText step={step} />
        {step.elsewhere && <p className="text-[12px] text-muted-foreground">{t("dlv.script.elsewhere", { note: step.elsewhere })}</p>}
      </div>
      <div className="grid content-start gap-3 rounded-lg bg-muted/50 p-3">
        <div className="grid grid-cols-2 gap-3">
          <CheckResult label={t("dlv.script.local")} result={step.local} />
          <CheckResult label={t("dlv.script.production")} result={step.production} />
        </div>
        {now && <CheckButtons projectKey={projectKey} code={code} step={step} />}
      </div>
    </li>
  );
}

/** The test script of the delivery: each criterion as a step to follow, grouped by requirement, each with OPEN. */
export function TestScript({ projectKey, delivery }: { projectKey: string; delivery: Pick<DeliveryDetail, "code" | "stage" | "script"> }) {
  const { t } = useI18n();
  const groups = [...new Set(delivery.script.map((s) => s.requirement))].map((req) => delivery.script.filter((s) => s.requirement === req));
  return (
    <Card>
      <CardHeader className="flex-col items-start gap-1">
        <CardTitle>{t("dlv.script.title")}</CardTitle>
        <p className="text-[12.5px] text-muted-foreground">{t("dlv.script.lead")}</p>
      </CardHeader>
      {groups.length === 0 && <p className="px-5 py-4 text-[13px] text-muted-foreground">{t("dlv.script.empty")}</p>}
      {groups.map((steps) => (
        <section key={steps[0]?.requirement} className="border-b px-5 pt-4 last:border-b-0">
          <ScriptGroupHead steps={steps} stage={delivery.stage} />
          <ol className="divide-y">
            {steps.map((s) => (
              <StepRow key={s.criterion} projectKey={projectKey} code={delivery.code} step={s} stage={delivery.stage} />
            ))}
          </ol>
        </section>
      ))}
    </Card>
  );
}
