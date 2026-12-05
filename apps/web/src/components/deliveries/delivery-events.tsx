import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { formatDateTime } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { byLabel, stageLabel } from "./labels";

type Event = DeliveryDetail["events"][number];

/** An event in a line: what happened, between which stages, and why. */
function eventText(t: ReturnType<typeof useI18n>["t"], e: Event): string {
  const what = t(`dlv.event.${e.kind}` as MessageKey);
  const move = e.from && e.to && e.from !== e.to ? `: ${stageLabel(t, e.from)} → ${stageLabel(t, e.to)}` : "";
  const loop = e.kind === "loop" ? ` ${e.loop}` : "";
  return `${what}${loop}${move}`;
}

/** What happened to the delivery, newest first: moves, loops, the merge, verdicts, answers. */
export function DeliveryEvents({ events }: { events: Event[] }) {
  const { t, lang } = useI18n();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dlv.events.title")}</CardTitle>
      </CardHeader>
      {events.length === 0 ? (
        <p className="px-5 py-4 text-[13px] text-muted-foreground">{t("dlv.events.empty")}</p>
      ) : (
        <ol className="grid max-h-[420px] gap-3 overflow-y-auto p-5">
          {events.map((e, i) => (
            <li key={`${e.kind}-${String(e.at)}-${i}`} className="grid gap-0.5 border-l-2 border-border pl-3 text-[13px]">
              <span className="font-medium">{eventText(t, e)}</span>
              {e.reason && <span className="text-muted-foreground">{e.reason}</span>}
              {e.commit && <span className="font-mono text-[11.5px] text-muted-foreground">{e.commit}</span>}
              <span className="text-[11.5px] text-muted-foreground">
                {formatDateTime(e.at, lang)} · {byLabel(t, e.actorType)} · {t("dlv.loop", { n: e.loop })}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
