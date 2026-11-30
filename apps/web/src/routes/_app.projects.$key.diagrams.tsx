import { lifecycleDiagram, qaFlowDiagram } from "@lastro/docs";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { MermaidView } from "@/components/diagrams/mermaid-view";
import { ModuleMap } from "@/components/diagrams/module-map";
import { SystemDiagrams } from "@/components/diagrams/system-diagrams";
import { TraceDiagram } from "@/components/diagrams/trace-diagram";
import { PageHeader } from "@/components/page-header";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { diagramsQuery } from "@/hooks/run-queries";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_app/projects/$key/diagrams")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(diagramsQuery(params.key)),
  component: Diagrams,
});

/** A traceability diagram of every requirement at once does not fit a screen past this many: pick one. */
const TRACE_ALL_UP_TO = 20;

type Data = ReturnType<typeof useDiagramsData>;
const useDiagramsData = (key: string) => useSuspenseQuery(diagramsQuery(key)).data;

/** A diagram with its title, what it shows and how to read it. */
function DiagramCard({ title, lead, read, action, source, minHeight, children }: { title: string; lead?: string; read?: string; action?: React.ReactNode; source?: string; minHeight?: number; children?: React.ReactNode }) {
  return (
    <Card className="min-w-0" role="region" aria-label={title}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {lead && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{lead}</p>}
        </div>
        {action}
      </CardHeader>
      {read && <p className="border-b bg-muted/40 px-5 py-2 text-[12.5px] text-muted-foreground">{read}</p>}
      <div className="px-5 py-4">{children ?? (source ? <MermaidView source={source} minHeight={minHeight} /> : null)}</div>
    </Card>
  );
}

function Section({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4">
      <div>
        <h2 className="text-[16px] font-semibold">{title}</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{lead}</p>
      </div>
      {children}
    </section>
  );
}

/** The traceability of one requirement (or every one, in a small project), starting with one being built. */
function TraceCard({ projectKey, data }: { projectKey: string; data: Data }) {
  const { t } = useI18n();
  const all = data.requirements.length <= TRACE_ALL_UP_TO;
  const first = data.requirements.find((r) => r.status === "building") ?? data.requirements[0];
  const [requirement, setRequirement] = useState(all ? "" : (first?.code ?? ""));
  const traced = requirement ? data.requirements.filter((r) => r.code === requirement) : data.requirements;
  return (
    <DiagramCard
      title={t("diagrams.trace")}
      lead={t("diagrams.trace.lead")}
      read={t("diagrams.trace.read")}
      action={
        <Select value={requirement} onChange={(e) => setRequirement(e.target.value)} className="h-8 w-auto max-w-[280px]" aria-label={t("diagrams.trace")}>
          {all && <option value="">{t("common.all")}</option>}
          {data.requirements.map((r) => <option key={r.code} value={r.code}>{r.code} · {r.title}</option>)}
        </Select>
      }
    >
      <TraceDiagram projectKey={projectKey} requirements={traced} tests={data.tests} minHeight={320} />
    </DiagramCard>
  );
}

function LifecycleCard({ data }: { data: Data }) {
  const { t, lang } = useI18n();
  const [pkg, setPkg] = useState("");
  const inPackage = pkg ? data.requirements.filter((r) => r.package === pkg) : data.requirements;
  const counts: Record<string, number> = {};
  for (const r of inPackage) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const blocked = {
    "captured>specified": [...new Set(inPackage.flatMap((r) => r.holds.toSpecified))],
    "specified>approved": [...new Set(inPackage.flatMap((r) => r.holds.toApproved))],
  };
  return (
    <DiagramCard
      title={t("diagrams.lifecycle")}
      lead={t("diagrams.lifecycle.lead")}
      read={t("diagrams.lifecycle.read")}
      action={
        data.packages.length > 0 ? (
          <Select value={pkg} onChange={(e) => setPkg(e.target.value)} className="h-8 w-auto max-w-[260px]" aria-label={t("spec.tabs.packages")}>
            <option value="">{t("common.all")}</option>
            {data.packages.map((p) => <option key={p.code} value={p.code}>{p.code} · {p.title}</option>)}
          </Select>
        ) : undefined
      }
      source={lifecycleDiagram(data.edges, counts, blocked, lang)}
      minHeight={260}
    />
  );
}

function Diagrams() {
  const { t, lang } = useI18n();
  const { key } = Route.useParams();
  const data = useDiagramsData(key);
  const [type, setType] = useState(data.types[0] ?? "");
  return (
    <>
      <PageHeader title={t("nav.diagrams")} description={t("diagrams.lead")} />
      <div className="grid grid-cols-1 gap-8">
        <Section title={t("diagrams.system")} lead={t("diagrams.system.lead")}>
          <SystemDiagrams projectKey={key} />
          <DiagramCard title={t("diagrams.modules")} lead={t("diagrams.modules.lead")} read={t("diagrams.modules.read")}>
            <ModuleMap projectKey={key} requirements={data.requirements} />
          </DiagramCard>
        </Section>
        <Section title={t("diagrams.quality")} lead={t("diagrams.quality.lead")}>
          {data.types.length > 0 && (
            <DiagramCard
              title={t("diagrams.flow")}
              lead={t("diagrams.flow.lead")}
              read={t("diagrams.flow.read")}
              action={<Select value={type} onChange={(e) => setType(e.target.value)} className="h-8 w-auto" aria-label={t("diagrams.flow")}>{data.types.map((x) => <option key={x} value={x}>{x}</option>)}</Select>}
              source={qaFlowDiagram(data.config, type, undefined, lang)}
              minHeight={140}
            />
          )}
          <TraceCard projectKey={key} data={data} />
          <LifecycleCard data={data} />
        </Section>
      </div>
    </>
  );
}
