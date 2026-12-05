import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";

interface Revision {
  id: string;
  number: number;
  reason: string;
  changes: string[];
  fromStatus: string;
  actorType: string;
  createdAt: string | Date;
}

/** The changes made after approval, newest first: each a revision with its reason and what it changed. */
export function RevisionsList({ revisions }: { revisions: Revision[] }) {
  const { t, lang } = useI18n();
  if (revisions.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("req.detail.revisions")} · {revisions.length}</CardTitle>
      </CardHeader>
      <ol className="divide-y text-[13px]">
        {revisions.map((r) => (
          <li key={r.id} className="grid gap-1 px-5 py-3">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-semibold">{t("req.detail.revision", { n: r.number })}</span>
              <span className="tabular font-mono text-[11.5px] text-muted-foreground">{formatDateTime(r.createdAt, lang)}</span>
              <span className="text-[12px] text-muted-foreground">
                {t(`actor.${r.actorType}` as MessageKey)} · {t("req.detail.revision.from", { status: t(`status.${r.fromStatus}` as MessageKey) })}
              </span>
            </div>
            <p className="leading-relaxed">{r.reason}</p>
            {r.changes.length > 0 && <p className="text-[12px] text-muted-foreground">{t("req.detail.revision.changes", { fields: r.changes.join(", ") })}</p>}
          </li>
        ))}
      </ol>
    </Card>
  );
}
