import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tooltip } from "@/components/ui/tooltip";
import type { ScriptStep } from "@/hooks/delivery-queries";
import { formatDuration } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

/** The checks a requirement's steps are counted by: in production from production on, else on the local build. */
const checkOf = (step: ScriptStep, stage: string) => (stage === "production" || stage === "done" ? step.production : step.local);

/** Opens the screen of the requirement on the local build, or says how to make it open. */
function OpenButton({ url }: { url: string | null }) {
  const { t } = useI18n();
  if (url)
    return (
      <Button asChild size="sm" variant="outline">
        <a href={url} target="_blank" rel="noreferrer">
          {t("dlv.script.open")} <ExternalLink />
        </a>
      </Button>
    );
  return (
    <Tooltip content={t("dlv.script.open.none")}>
      <span tabIndex={0}>
        <Button size="sm" variant="outline" disabled>
          {t("dlv.script.open")} <ExternalLink />
        </Button>
      </span>
    </Tooltip>
  );
}

/** A requirement in the script: its code and title, its steps checked so far, the tests still ahead, and OPEN. */
export function ScriptGroupHead({ steps, stage }: { steps: ScriptStep[]; stage: string }) {
  const { t } = useI18n();
  const first = steps[0] as ScriptStep;
  const done = steps.filter((s) => checkOf(s, stage)?.passed).length;
  const ahead = steps.filter((s) => !checkOf(s, stage)?.passed).map((s) => s.durationMs).filter((d): d is number => d !== null);
  const eta = ahead.length ? ahead.reduce((a, b) => a + b, 0) : null;
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 text-[13px] font-semibold">
          <span className="font-mono text-[12px] text-primary">{first.requirement}</span> · {first.title}
        </h3>
        <OpenButton url={first.open} />
      </div>
      <div className="flex items-center gap-3 text-[12px] tabular-nums text-muted-foreground">
        <Progress value={steps.length ? Math.round((done / steps.length) * 100) : 0} tone={done === steps.length ? "success" : "primary"} className="max-w-[220px] flex-1" />
        <span className="font-medium text-foreground">{t("dlv.script.progress", { done, total: steps.length })}</span>
        {eta !== null && <span>· {t("dlv.script.eta", { time: formatDuration(eta) })}</span>}
      </div>
    </div>
  );
}
