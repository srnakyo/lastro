import { useQuery } from "@tanstack/react-query";
import { Maximize2, Minimize2, Network } from "lucide-react";
import { useState } from "react";
import { MermaidView } from "@/components/diagrams/mermaid-view";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { systemDiagramsQuery } from "@/hooks/run-queries";
import { formatDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

interface Diagram {
  slug: string;
  title: string;
  about: string | null;
  source: string;
  updatedAt: Date | string;
}

/** One diagram: fitted to the card's width so it is seen whole, or at its real size to read the details. */
function DiagramCard({ d }: { d: Diagram }) {
  const { t, lang } = useI18n();
  const [real, setReal] = useState(false);
  return (
    <Card className="min-w-0" role="region" aria-label={d.title}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{d.title}</CardTitle>
          {d.about && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{d.about}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-[12px] text-muted-foreground">{t("diagrams.system.updated", { when: formatDateTime(d.updatedAt, lang) })}</span>
          <Button variant="outline" size="sm" onClick={() => setReal(!real)}>
            {real ? <Minimize2 /> : <Maximize2 />} {real ? t("diagrams.system.fit") : t("diagrams.system.real")}
          </Button>
        </div>
      </CardHeader>
      <div className="px-5 py-4">
        <MermaidView source={d.source} minHeight={200} fit={!real} />
      </div>
    </Card>
  );
}

/** The diagrams of the system the agent drew (architecture, main flows, data model), each in its own card. */
export function SystemDiagrams({ projectKey }: { projectKey: string }) {
  const { t } = useI18n();
  const { data } = useQuery(systemDiagramsQuery(projectKey));
  if (!data) return <Skeleton className="h-40 w-full" />;
  if (data.length === 0) {
    return (
      <Card className="flex items-start gap-4 p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground [&>svg]:size-5"><Network /></span>
        <div className="min-w-0">
          <p className="text-[14px] font-semibold">{t("diagrams.system.empty")}</p>
          <p className="mt-1 text-[13px] text-muted-foreground">{t("diagrams.system.empty.body")}</p>
          <code className="mt-2 block overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-[12px]">lastro diagram put architecture --title "…" --file architecture.mmd</code>
        </div>
      </Card>
    );
  }
  return (
    <div className="grid gap-5">
      {data.map((d) => (
        <DiagramCard key={d.slug} d={d} />
      ))}
    </div>
  );
}
