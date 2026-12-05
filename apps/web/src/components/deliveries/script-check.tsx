import { Check, X } from "lucide-react";
import { useState } from "react";
import { FormDialog } from "@/components/common/form-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ScriptStep } from "@/hooks/delivery-queries";
import { useDeliveryAction } from "@/hooks/use-delivery-action";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { byLabel } from "./labels";

type Result = ScriptStep["local"];

/** What a step's check says on one stage: passed, failed with the note, or still to check. */
export function CheckResult({ label, result }: { label: string; result: Result }) {
  const { t } = useI18n();
  const tone = !result ? "text-muted-foreground" : result.passed ? "text-success" : "text-destructive";
  const Icon = !result ? null : result.passed ? Check : X;
  return (
    <div className="grid gap-0.5 text-[12.5px]">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={cn("inline-flex items-center gap-1 font-medium", tone)}>
        {Icon && <Icon className="size-3.5" strokeWidth={3} />}
        {!result ? t("dlv.script.pending") : result.passed ? t("dlv.script.passed") : t("dlv.script.failed")}
        {result && <span className="font-normal text-muted-foreground">· {byLabel(t, result.actorType)}</span>}
      </span>
      {result?.note && <span className="text-muted-foreground">{result.note}</span>}
    </div>
  );
}

/** Marks a step passed, or failed with what went wrong: the person following the script, as the agent does. */
export function CheckButtons({ projectKey, code, step }: { projectKey: string; code: string; step: ScriptStep }) {
  const { t } = useI18n();
  const { act, pending } = useDeliveryAction(projectKey, code);
  const [note, setNote] = useState("");
  const target = { requirement: step.requirement, criterion: step.criterion };
  const name = `${step.requirement} ${step.criterion}`;
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" className="border-success/40 text-success hover:bg-success/10" disabled={pending} onClick={() => act({ action: "check", input: { ...target, passed: true } })}>
        <Check /> {t("dlv.script.pass")}
      </Button>
      <FormDialog trigger={<Button size="sm" variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10"><X /> {t("dlv.script.fail")}</Button>} title={t("dlv.script.fail.title", { step: name })} description={t("dlv.script.fail.body")} submitLabel={t("dlv.script.fail")} disabled={note.trim() === ""} onSubmit={async () => {
        const done = await act({ action: "check", input: { ...target, passed: false, note: note.trim() } });
        if (done) setNote("");
        return done;
      }}>
        <label className="grid gap-1.5 text-[13px] font-medium">
          {t("dlv.script.note")}
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} />
        </label>
      </FormDialog>
    </div>
  );
}
