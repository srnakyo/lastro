import { SCOPE_QUESTIONS, type ScopeQuestion } from "@lastro/shared";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { FormDialog } from "@/components/common/form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useDeliveryAction } from "@/hooks/use-delivery-action";
import { useI18n, type MessageKey } from "@/lib/i18n";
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

/** The scope questions and their answers: what the delivery solves, what is in, the rules, the proof, the size. */
export function ScopeAnswers({ projectKey, code, answers }: { projectKey: string; code: string; answers: Answer[] }) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dlv.answers.title")}</CardTitle>
      </CardHeader>
      <dl className="grid divide-y px-5 pb-2">
        {SCOPE_QUESTIONS.map((q) => {
          const a = answers.find((x) => x.question === q);
          return (
            <div key={q} className="flex items-start gap-3 py-3">
              <div className="min-w-0 flex-1">
                <dt className="text-[12.5px] font-medium text-muted-foreground">{t(`dlv.q.${q}` as MessageKey)}</dt>
                {a ? (
                  <dd className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed">
                    {a.answer} <span className="text-[11.5px] text-muted-foreground">· {byLabel(t, a.actorType)}</span>
                  </dd>
                ) : null}
              </div>
              <AnswerButton projectKey={projectKey} code={code} question={q} current={a?.answer ?? ""} />
            </div>
          );
        })}
      </dl>
    </Card>
  );
}
