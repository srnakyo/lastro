import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { CriticsCard } from "@/components/deliveries/critics-card";
import { DeliveryEvents } from "@/components/deliveries/delivery-events";
import { DeliveryItems } from "@/components/deliveries/delivery-items";
import { DeliveryStepper } from "@/components/deliveries/delivery-stepper";
import { MergeCard } from "@/components/deliveries/merge-card";
import { NowCard } from "@/components/deliveries/now-card";
import { PlanWaves } from "@/components/deliveries/plan-waves";
import { ProductionCard } from "@/components/deliveries/production-card";
import { ReviewCard } from "@/components/deliveries/review-card";
import { ScopeAnswers } from "@/components/deliveries/scope-answers";
import { TestScript } from "@/components/deliveries/test-script";
import { PageHeader } from "@/components/page-header";
import { MachinesCard } from "@/components/running/machines-card";
import { Badge } from "@/components/ui/badge";
import { deliveryQuery, type DeliveryDetail } from "@/hooks/delivery-queries";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_app/projects/$key/deliveries/$code")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(deliveryQuery(params.key, params.code)),
  component: DeliveryPage,
});

const FROM_REVIEW = ["review", "merge", "production", "done"];
const FROM_MERGE = ["merge", "production", "done"];
const FROM_PRODUCTION = ["production", "done"];

/** The cards of the stage the delivery is in come first; the rest follow in the order of the line. */
function StageCards({ projectKey, delivery }: { projectKey: string; delivery: DeliveryDetail }) {
  const closed = !!delivery.closedAt;
  const scope = <ScopeAnswers key="scope" projectKey={projectKey} code={delivery.code} stage={delivery.stage} answers={delivery.answers} />;
  const items = <DeliveryItems key="items" projectKey={projectKey} code={delivery.code} items={delivery.items} closed={closed} />;
  const waves = <PlanWaves key="waves" projectKey={projectKey} delivery={delivery} />;
  const script = <TestScript key="script" projectKey={projectKey} delivery={delivery} />;
  const review = FROM_REVIEW.includes(delivery.stage) ? <ReviewCard key="review" projectKey={projectKey} delivery={delivery} /> : null;
  const merge = FROM_MERGE.includes(delivery.stage) || delivery.merge.pullRequest ? <MergeCard key="merge" projectKey={projectKey} delivery={delivery} /> : null;
  const production = FROM_PRODUCTION.includes(delivery.stage) || delivery.production.startedAt ? <ProductionCard key="production" delivery={delivery} /> : null;
  const first = {
    scope: [scope, items],
    requirements: [items, script],
    plan: [waves, items],
    build: [waves, items],
    local_test: [script, waves],
    review: [review, script],
    merge: [merge, review],
    production: [production, script],
    done: [production, script],
  }[delivery.stage];
  const rest = [scope, items, waves, script, review, merge, production].filter((c) => c && !first.includes(c));
  return <>{[...first, ...rest].filter(Boolean)}</>;
}

/** One delivery, step by step: the line, NOW and MISSING, then the stage's own cards. */
function DeliveryPage() {
  const { t } = useI18n();
  const { key, code } = Route.useParams();
  const { data: delivery } = useSuspenseQuery(deliveryQuery(key, code));
  return (
    <>
      <Link to="/projects/$key" params={{ key }} className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> {t("nav.deliveries")}
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {delivery.title}
            <Badge tone={delivery.loop > 1 ? "warning" : "neutral"}>{t("dlv.loop", { n: delivery.loop })}</Badge>
          </span>
        }
        description={
          <>
            <span className="font-mono text-[12px]">{delivery.code}</span>
            {delivery.goal && <> · {delivery.goal}</>}
          </>
        }
      />
      <div className="grid gap-4">
        <DeliveryStepper delivery={delivery} />
        <NowCard projectKey={key} delivery={delivery} />
        <div className="grid items-start gap-4 xl:grid-cols-12">
          <div className="grid min-w-0 content-start gap-4 xl:col-span-8">
            <StageCards projectKey={key} delivery={delivery} />
          </div>
          <div className="grid min-w-0 content-start gap-4 xl:col-span-4">
            {delivery.critiques.length > 0 && <CriticsCard delivery={delivery} />}
            <MachinesCard />
            <DeliveryEvents events={delivery.events} />
          </div>
        </div>
      </div>
    </>
  );
}
