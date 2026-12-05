import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { LayoutDashboard, Milestone } from "lucide-react";
import { DeliveryCard } from "@/components/deliveries/delivery-card";
import { NewDelivery } from "@/components/deliveries/new-delivery";
import { PageHeader } from "@/components/page-header";
import { ContentLanguage } from "@/components/projects/content-language";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { deliveriesQuery, type DeliverySummary } from "@/hooks/delivery-queries";
import { projectQuery } from "@/hooks/queries";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_app/projects/$key/")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(deliveriesQuery(params.key)),
  component: Board,
});

/** A titled group of deliveries on the board. */
function Lane({ title, projectKey, deliveries }: { title: string; projectKey: string; deliveries: DeliverySummary[] }) {
  if (deliveries.length === 0) return null;
  return (
    <section className="grid gap-3">
      <h2 className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title} · {deliveries.length}
      </h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {deliveries.map((d) => (
          <DeliveryCard key={d.code} projectKey={projectKey} delivery={d} />
        ))}
      </div>
    </section>
  );
}

/** The project opens on its trail: the deliveries in progress first, each where it is and what it misses. */
function Board() {
  const { t } = useI18n();
  const { key } = Route.useParams();
  const { data: project } = useSuspenseQuery(projectQuery(key));
  const { data: deliveries } = useSuspenseQuery(deliveriesQuery(key));
  const open = deliveries.filter((d) => !d.closedAt);
  const closed = deliveries.filter((d) => d.closedAt);
  return (
    <>
      <PageHeader
        title={project.name}
        description={project.description ?? t("dlv.board.lead")}
        actions={
          <>
            <ContentLanguage language={project.language} />
            <Button asChild variant="outline">
              <Link to="/projects/$key/overview" params={{ key }}><LayoutDashboard /> {t("dlv.board.overview")}</Link>
            </Button>
            <NewDelivery projectKey={key} />
          </>
        }
      />
      {deliveries.length === 0 ? (
        <EmptyState icon={<Milestone />} title={t("dlv.board.empty.title")} body={t("dlv.board.empty.body")} action={<NewDelivery projectKey={key} />} />
      ) : (
        <div className="grid gap-8">
          <Lane title={t("dlv.board.open")} projectKey={key} deliveries={open} />
          <Lane title={t("dlv.board.closed")} projectKey={key} deliveries={closed} />
        </div>
      )}
    </>
  );
}
