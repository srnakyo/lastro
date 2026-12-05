import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { formatDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { GateBadge } from "./gate-badge";
import type { ProjectSummary } from "./project-card";

const Count = ({ value, danger }: { value: number; danger?: boolean }) => <span className={cn("tabular font-semibold", danger && value > 0 && "text-destructive")}>{value}</span>;

function Coverage({ project }: { project: ProjectSummary }) {
  const { t } = useI18n();
  if (project.requirements === 0) return <span className="text-[12px] text-muted-foreground">{t("projects.empty.requirements")}</span>;
  return (
    <span className="flex items-center gap-2">
      <Progress value={project.coverage} className="w-16" />
      <span className="tabular w-9 text-right font-medium">{project.coverage}%</span>
    </span>
  );
}

function Row({ project }: { project: ProjectSummary }) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  return (
    // The whole row opens the project; the name is the link a keyboard reaches.
    <tr className="cursor-pointer align-middle hover:bg-accent/40" onClick={() => void navigate({ to: "/projects/$key", params: { key: project.key } })}>
      <td className="min-w-0 px-5 py-3">
        <Link to="/projects/$key" params={{ key: project.key }} className="font-semibold hover:text-primary" onClick={(e) => e.stopPropagation()}>
          {project.name}
        </Link>
        <p className="truncate text-[12px] text-muted-foreground">
          <span className="font-mono">{project.key}</span>
          {project.description && <span className="hidden @3xl:inline"> · {project.description}</span>}
        </p>
      </td>
      <td className="px-3 py-3"><GateBadge gate={project.gate} /></td>
      <td className="hidden px-3 py-3 text-right @3xl:table-cell"><Count value={project.requirements} /></td>
      <td className="hidden px-3 py-3 text-right @3xl:table-cell"><Count value={project.pending} /></td>
      <td className="hidden px-3 py-3 text-right @4xl:table-cell"><Count value={project.tests.failed} danger /></td>
      <td className="hidden px-3 py-3 @xl:table-cell"><Coverage project={project} /></td>
      <td className="hidden px-3 py-3 text-[12px] text-muted-foreground @5xl:table-cell">{project.lastRun ? formatDateTime(project.lastRun.startedAt, lang) : t("home.noRuns")}</td>
      <td className="w-10 pr-4 text-muted-foreground"><ChevronRight className="size-4" /></td>
    </tr>
  );
}

/** The projects as a table: one line each, fixed columns (widths on the head), only the ones that fit its width. */
export function ProjectsTable({ projects }: { projects: ProjectSummary[] }) {
  const { t } = useI18n();
  const head = "px-3 py-2.5 font-medium";
  return (
    // Columns come in as the table itself grows, not the window: the sidebar takes part of the screen.
    <div className="@container overflow-x-auto">
      <table className="w-full table-fixed text-[13px]">
        <thead>
          <tr className="border-b text-left text-[11.5px] uppercase tracking-wide text-muted-foreground">
            <th className="px-5 py-2.5 font-medium">{t("projects.col.project")}</th>
            <th className={cn(head, "w-[164px]")}>{t("projects.col.gate")}</th>
            <th className={cn(head, "hidden w-[108px] text-right @3xl:table-cell")}>{t("home.requirements")}</th>
            <th className={cn(head, "hidden w-[96px] text-right @3xl:table-cell")}>{t("home.pending")}</th>
            <th className={cn(head, "hidden w-[112px] text-right @4xl:table-cell")}>{t("projects.col.failed")}</th>
            <th className={cn(head, "hidden w-[150px] @xl:table-cell")}>{t("projects.col.coverage")}</th>
            <th className={cn(head, "hidden w-[150px] @5xl:table-cell")}>{t("home.lastRun")}</th>
            <th className="w-10" aria-hidden />
          </tr>
        </thead>
        <tbody className="divide-y">
          {projects.map((p) => (
            <Row key={p.key} project={p} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
