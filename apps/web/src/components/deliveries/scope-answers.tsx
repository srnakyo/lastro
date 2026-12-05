import { SCOPE_QUESTIONS, type ScopeQuestion } from "@lastro/shared";
import { Check, Pencil } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { FormDialog } from "@/components/common/form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useDeliveryAction } from "@/hooks/use-delivery-action";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { gateStates, type GateState } from "./gates";
import { byLabel } from "./labels";

type Answer = DeliveryDetail["answers"][number];

/** Answers one scope question, or changes its answer. */
function AnswerButton({ projectKey, code, question, current }: { projectKey: string; code: string; question: ScopeQuestion; current: string }) {
  const { t } = useI18n();
  const { act } = useDeliveryAction(projectKey, code);
  const [answer, setAnswer] = useState(current);
  const trigger = current ? <Button size="sm" variant="ghost" aria-label={t("dlv.answer.edit")}><Pencil /></Button> : <Button size="sm" variant="outline">{t("dlv.answer")}</Button>;
  return (
    <FormDialog trigger={trigger} title={t(`dlv.q.${question}` as MessageKey)} submitLabel={t("dlv.answer")} disabled={answer.trim() === ""} onSubmit={() => act({ action: "answer", input: { question, answer: answer.trim() } })}>
      <label className="grid gap-1.5 text-[13px] font-medium">
        {t("dlv.answer.label")}
        <Textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={5} />
      </label>
    </FormDialog>
  );
}

const MARK: Record<GateState, string> = {
  closed: "border-success bg-success text-white",
  asking: "border-primary bg-primary text-primary-foreground ring-4 ring-primary/15",
  waits: "border-border bg-card text-muted-foreground",
  open: "border-warning bg-card text-warning",
};

/** The line between two gates: lit when the gate above closed, with what it does to the next one. */
function Connector({ free }: { free: boolean }) {
  const { t } = useI18n();
  return (
    <li className="flex items-center gap-3 pl-[19px]" aria-hidden>
      <span className={cn("h-6 w-0.5 rounded-full", free ? "bg-success" : "bg-border")} />
      <span className="text-[10.5px] uppercase tracking-wide text-muted-foreground">{free ? t("dlv.gate.link.free") : t("dlv.gate.link.held")}</span>
    </li>
  );
}

function Gate({ index, question, state, answer, children }: { index: number; question: ScopeQuestion; state: GateState; answer: Answer | undefined; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <li className={cn("flex items-start gap-3 rounded-lg p-1.5", state === "asking" && "bg-primary/6")}>
      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 text-[12px] font-bold", MARK[state])}>{state === "closed" ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}</span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-semibold">
          {t(`dlv.q.${question}` as MessageKey)}
          <span className={cn("text-[11px] font-medium uppercase tracking-wide", state === "closed" ? "text-success" : state === "asking" ? "text-primary" : state === "open" ? "text-warning" : "text-muted-foreground")}>{t(`dlv.gate.${state}`)}</span>
        </p>
        {answer && (
          <p className="mt-1 line-clamp-3 whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground" title={answer.answer}>
            {answer.answer} <span className="text-[11.5px]">· {byLabel(t, answer.actorType)}</span>
          </p>
        )}
      </div>
      {children}
    </li>
  );
}

/** The scope as a ladder of gates: each question closes one, the next opens after it, and the last approves the scope. */
export function ScopeAnswers({ projectKey, code, stage, answers }: { projectKey: string; code: string; stage: string; answers: Answer[] }) {
  const { t } = useI18n();
  const states = gateStates(answers, stage === "scope");
  const approved = stage !== "scope";
  return (
    <Card>
      <CardHeader className="flex-col items-start gap-1">
        <CardTitle>{t("dlv.ladder.title")}</CardTitle>
        <p className="text-[12.5px] text-muted-foreground">{t("dlv.ladder.lead")}</p>
      </CardHeader>
      <ol className="grid px-4 pb-4">
        {SCOPE_QUESTIONS.map((q, i) => {
          const a = answers.find((x) => x.question === q);
          return (
            <Fragment key={q}>
              <Gate index={i} question={q} state={states[i] as GateState} answer={a}>
                <AnswerButton projectKey={projectKey} code={code} question={q} current={a?.answer ?? ""} />
              </Gate>
              <Connector free={states[i] === "closed"} />
            </Fragment>
          );
        })}
        <li className={cn("flex items-start gap-3 rounded-lg p-1.5", approved && "bg-success/6")}>
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2", approved ? "border-success bg-success text-white" : "border-dashed border-border text-muted-foreground")}>
            <Check className="size-3.5" strokeWidth={3} />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className={cn("text-[13px] font-semibold", approved ? "text-success" : "text-muted-foreground")}>{t("dlv.gate.approved")}</p>
            <p className="text-[12.5px] text-muted-foreground">{approved ? t("dlv.gate.approved.done") : t("dlv.gate.approved.pending")}</p>
          </div>
        </li>
      </ol>
    </Card>
  );
}
