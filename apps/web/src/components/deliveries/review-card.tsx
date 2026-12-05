import { Check, MessageSquareWarning, X } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useDeliveryAction } from "@/hooks/use-delivery-action";
import { useI18n } from "@/lib/i18n";
import { RichText } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

type Review = Pick<DeliveryDetail, "code" | "stage" | "loop" | "items" | "verdict">;

/** The review run of one requirement in this loop: passed, failed or not run yet. */
function ReviewRun({ item }: { item: Review["items"][number] }) {
  const { t } = useI18n();
  const run = item.review;
  const Icon = !run ? null : run.passed ? Check : X;
  return (
    <li className="flex items-center justify-between gap-3 py-2 text-[13px]">
      <span className="font-mono text-[12px] font-medium">{item.code}</span>
      <span className={cn("inline-flex items-center gap-1", !run ? "text-muted-foreground" : run.passed ? "text-success" : "font-medium text-destructive")}>
        {Icon && <Icon className="size-3.5" strokeWidth={3} />}
        {!run ? t("dlv.review.run.none") : run.passed ? t("dlv.review.run.passed") : t("dlv.review.run.failed")}
      </span>
    </li>
  );
}

/** The verdict of this loop's review, or the buttons to give it. */
function Verdict({ projectKey, delivery }: { projectKey: string; delivery: Review }) {
  const { t } = useI18n();
  const { act } = useDeliveryAction(projectKey, delivery.code);
  const { verdict } = delivery;
  if (verdict?.approved) return <p className="flex items-center gap-2 text-[13px] font-medium text-success"><Check className="size-4" /> {t("dlv.review.approved")}</p>;
  return (
    <div className="grid gap-3">
      {verdict && !verdict.approved && (
        <p className="flex items-start gap-2 text-[13px] font-medium text-destructive">
          <MessageSquareWarning className="mt-0.5 size-4 shrink-0" /> {t("dlv.review.rejectedNote", { note: verdict.note ?? "" })}
        </p>
      )}
      {delivery.stage === "review" && (
        <div className="flex flex-wrap gap-2">
          <ConfirmDialog trigger={<Button variant="outline"><MessageSquareWarning /> {t("dlv.review.changes")}</Button>} title={t("dlv.review.changes.title")} description={t("dlv.review.changes.body")} confirmLabel={t("dlv.review.changes")} reasonLabel={t("dlv.review.note")} destructive onConfirm={(note) => act({ action: "verdict", input: { approved: false, note } })} />
          <ConfirmDialog trigger={<Button><Check /> {t("dlv.review.approve")}</Button>} title={t("dlv.review.approve.title", { n: delivery.loop })} description={t("dlv.review.approve.body")} confirmLabel={t("dlv.review.approve")} onConfirm={() => act({ action: "verdict", input: { approved: true } })} />
        </div>
      )}
    </div>
  );
}

/** The review of this loop: each requirement's full run and the verdict. */
export function ReviewCard({ projectKey, delivery }: { projectKey: string; delivery: Review }) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dlv.review.title")} · {t("dlv.loop", { n: delivery.loop })}</CardTitle>
      </CardHeader>
      <div className="grid gap-4 p-5">
        <ul className="divide-y">
          {delivery.items.map((i) => (
            <ReviewRun key={i.code} item={i} />
          ))}
        </ul>
        {delivery.items.some((i) => !i.review) && (
          <p className="text-[12.5px] text-muted-foreground">
            <RichText text={t("dlv.review.run.hint", { code: delivery.code })} />
          </p>
        )}
        <Verdict projectKey={projectKey} delivery={delivery} />
      </div>
    </Card>
  );
}
