import { Check, ExternalLink, GitMerge, GitPullRequest } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useDeliveryAction } from "@/hooks/use-delivery-action";
import { useI18n } from "@/lib/i18n";
import { RichText } from "@/lib/rich-text";
import { ConditionLine } from "./condition-list";
import { CopyBlock } from "./copy-block";

type Merge = Pick<DeliveryDetail, "code" | "stage" | "loop" | "merge">;
type PullRequest = NonNullable<DeliveryDetail["merge"]["pullRequest"]>;

const short = (sha: string | null | undefined) => (sha ? sha.slice(0, 7) : "—");
const MERGEABLE_TONE: Record<string, BadgeTone> = { clean: "success", conflict: "danger", unknown: "neutral" };
const CI_TONE: Record<string, BadgeTone> = { passed: "success", failed: "danger", pending: "warning", none: "neutral" };

/** The pull request: its number and address, whether it merges clean, its CI, and the head against the commit reviewed. */
function PullRequestLine({ merge, pr }: { merge: Merge["merge"]; pr: PullRequest }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <GitPullRequest className="size-4 text-muted-foreground" />
        <a href={pr.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-[13px] font-semibold hover:text-primary">{pr.number ? `#${pr.number}` : pr.url}</a>
        <Badge tone={MERGEABLE_TONE[pr.mergeable]}>{t(`dlv.merge.mergeable.${pr.mergeable}`)}</Badge>
        <Badge tone={CI_TONE[pr.ci]}>{t(`dlv.merge.ci.${pr.ci}`)}</Badge>
        <Button asChild size="sm" variant="outline" className="ml-auto">
          <a href={pr.url} target="_blank" rel="noreferrer">{t("dlv.merge.openPr")} <ExternalLink /></a>
        </Button>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[12.5px]">
        <dt className="text-muted-foreground">{t("dlv.merge.head")}</dt>
        <dd className="font-mono font-semibold">
          {short(pr.head)} <span className={merge.headReviewed ? "font-sans font-normal text-success" : "font-sans font-normal text-destructive"}>· {merge.headReviewed ? t("dlv.merge.same") : merge.reviewed ? t("dlv.merge.moved") : t("dlv.merge.unknown")}</span>
        </dd>
        <dt className="text-muted-foreground">{t("dlv.merge.reviewed")}</dt>
        <dd className="font-mono">{short(merge.reviewed)}</dd>
      </dl>
    </div>
  );
}

/** The person's OK for the head, or the button to give it while the delivery is at the merge. */
function MergeOk({ projectKey, delivery, pr }: { projectKey: string; delivery: Merge; pr: PullRequest }) {
  const { t } = useI18n();
  const { act } = useDeliveryAction(projectKey, delivery.code);
  if (delivery.merge.ok) return <p className="flex items-center gap-2 text-[13px] font-medium text-success"><Check className="size-4" /> {t("dlv.merge.ok.given", { sha: short(delivery.merge.ok.commit) })}</p>;
  if (delivery.stage !== "merge") return null;
  return (
    <div>
      <ConfirmDialog
        trigger={<Button><Check /> {t("dlv.merge.ok")}</Button>}
        title={t("dlv.merge.ok.title", { sha: short(pr.head) })}
        description={t("dlv.merge.ok.body")}
        confirmLabel={t("dlv.merge.ok")}
        onConfirm={() => act({ action: "merge_ok", input: { commit: pr.head } })}
      />
    </div>
  );
}

/**
 * The merge of this loop: CAN MERGE when every condition holds, the pull request and the SHA reviewed, the
 * named conditions, the person's OK, the command that merges it, and how to roll it back.
 */
export function MergeCard({ projectKey, delivery }: { projectKey: string; delivery: Merge }) {
  const { t } = useI18n();
  const { merge } = delivery;
  const pr = merge.pullRequest;
  const done = merge.conditions.filter((c) => c.done).length;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dlv.merge.title")} · {t("dlv.loop", { n: delivery.loop })}</CardTitle>
      </CardHeader>
      <div className="grid gap-4 p-5">
        {merge.ready && (
          <div className="flex items-start gap-3 rounded-lg border border-success/40 bg-success/8 p-3">
            <GitMerge className="mt-0.5 size-5 shrink-0 text-success" />
            <div>
              <p className="text-[14px] font-bold uppercase tracking-wide text-success">{t("dlv.merge.can")}</p>
              {pr && <p className="text-[12.5px] text-muted-foreground">{t("dlv.merge.can.body", { sha: short(pr.head) })}</p>}
            </div>
          </div>
        )}
        {pr ? <PullRequestLine merge={merge} pr={pr} /> : <p className="text-[12.5px] text-muted-foreground"><RichText text={t("dlv.merge.noPr", { code: delivery.code })} /></p>}
        <section className="grid gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("dlv.merge.conditions", { done, total: merge.conditions.length })}</h3>
          <ul className="grid gap-1.5">
            {merge.conditions.map((c, i) => (
              <ConditionLine key={`${c.key}-${c.detail ?? i}`} condition={c} />
            ))}
          </ul>
        </section>
        {pr && <MergeOk projectKey={projectKey} delivery={delivery} pr={pr} />}
        {merge.commands.merge && <CopyBlock label={t("dlv.merge.command")} text={merge.commands.merge} />}
        <CopyBlock label={t("dlv.merge.then")} text={merge.commands.record} />
        <CopyBlock label={t("dlv.merge.rollback")} text={merge.rollback} />
      </div>
    </Card>
  );
}
