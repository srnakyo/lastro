import { DELIVERY_STAGES, type DeliveryStage } from "@lastro/shared";
import { ArrowRight, GitMerge, RotateCcw, Undo2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { FormDialog } from "@/components/common/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useDeliveryAction } from "@/hooks/use-delivery-action";
import { useI18n } from "@/lib/i18n";
import { stageLabel } from "./labels";

type Moves = Pick<DeliveryDetail, "code" | "stage" | "loop" | "ready" | "rejected">;

const following = (stage: DeliveryStage) => DELIVERY_STAGES[DELIVERY_STAGES.indexOf(stage) + 1] ?? "done";

/** The merge: delivers the requirements and locks their criteria; the commit is noted when given. */
function MergeButton({ projectKey, delivery }: { projectKey: string; delivery: Moves }) {
  const { t } = useI18n();
  const { act } = useDeliveryAction(projectKey, delivery.code);
  const [commit, setCommit] = useState("");
  return (
    <FormDialog trigger={<Button><GitMerge /> {t("dlv.next.merge")}</Button>} title={t("dlv.next.merge.title")} description={t("dlv.next.merge.body")} submitLabel={t("dlv.next.merge")} onSubmit={() => act({ action: "next", input: commit.trim() ? { commit: commit.trim() } : {} })}>
      <label className="grid gap-1.5 text-[13px] font-medium">
        {t("dlv.next.commit")}
        <Input value={commit} onChange={(e) => setCommit(e.target.value)} placeholder="a1b2c3d" />
      </label>
    </FormDialog>
  );
}

/** Moves on: to the next stage, or to the next loop when something failed. */
function NextButton({ projectKey, delivery }: { projectKey: string; delivery: Moves }) {
  const { t } = useI18n();
  const { act } = useDeliveryAction(projectKey, delivery.code);
  const next = () => act({ action: "next", input: {} });
  if (delivery.rejected) {
    const n = delivery.loop + 1;
    return <ConfirmDialog trigger={<Button variant="destructive"><RotateCcw /> {t("dlv.next.loop", { n })}</Button>} title={t("dlv.next.loop.title", { n })} description={t("dlv.next.loop.body")} confirmLabel={t("dlv.next.loop", { n })} onConfirm={next} />;
  }
  if (delivery.stage === "merge") return <MergeButton projectKey={projectKey} delivery={delivery} />;
  const to = stageLabel(t, following(delivery.stage));
  return (
    <ConfirmDialog
      trigger={<Button disabled={!delivery.ready}>{t("dlv.next")} <ArrowRight /></Button>}
      title={t("dlv.next.title", { stage: to })}
      description={t("dlv.next.body", { stage: stageLabel(t, delivery.stage) })}
      confirmLabel={t("dlv.next")}
      onConfirm={next}
    />
  );
}

/** Goes back to an earlier stage, with the reason. */
function BackButton({ projectKey, delivery }: { projectKey: string; delivery: Moves }) {
  const { t } = useI18n();
  const { act } = useDeliveryAction(projectKey, delivery.code);
  const behind = DELIVERY_STAGES.slice(0, DELIVERY_STAGES.indexOf(delivery.stage));
  const [to, setTo] = useState<DeliveryStage>(behind.includes("plan") && DELIVERY_STAGES.indexOf(delivery.stage) > DELIVERY_STAGES.indexOf("plan") ? "plan" : (behind.at(-1) ?? "scope"));
  const [reason, setReason] = useState("");
  if (behind.length === 0) return null;
  return (
    <FormDialog trigger={<Button variant="outline"><Undo2 /> {t("dlv.back")}</Button>} title={t("dlv.back.title")} description={t("dlv.back.body")} submitLabel={t("dlv.back")} disabled={reason.trim() === ""} onSubmit={() => act({ action: "back", input: { to, reason: reason.trim() } })}>
      <label className="grid gap-1.5 text-[13px] font-medium">
        {t("dlv.back.to")}
        <Select value={to} onChange={(e) => setTo(e.target.value as DeliveryStage)}>
          {behind.map((s) => (
            <option key={s} value={s}>{stageLabel(t, s)}</option>
          ))}
        </Select>
      </label>
      <label className="grid gap-1.5 text-[13px] font-medium">
        {t("dlv.back.reason")}
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
    </FormDialog>
  );
}

/** Move on and go back: the same the agent does with `lastro dlv next` and `lastro dlv back`. */
export function DeliveryMoves({ projectKey, delivery }: { projectKey: string; delivery: Moves }) {
  if (delivery.stage === "done") return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <BackButton projectKey={projectKey} delivery={delivery} />
      <NextButton projectKey={projectKey} delivery={delivery} />
    </div>
  );
}
