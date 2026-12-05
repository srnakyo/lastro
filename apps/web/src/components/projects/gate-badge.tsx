import { CircleCheck, CircleDashed, CircleX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/tooltip";
import { useI18n } from "@/lib/i18n";

export type Gate = "passing" | "failing" | "no_runs";

const GATE = {
  passing: { icon: CircleCheck, tone: "success" as const },
  failing: { icon: CircleX, tone: "danger" as const },
  no_runs: { icon: CircleDashed, tone: "neutral" as const },
};

/** The state of a project's gate, with what it means on hover. */
export function GateBadge({ gate }: { gate: Gate }) {
  const { t } = useI18n();
  const { icon: Icon, tone } = GATE[gate];
  return (
    <Tooltip content={t(`gate.help.${gate}`)}>
      <span className="shrink-0">
        <Badge tone={tone}>
          <Icon className="size-3.5" /> {t(`gate.${gate}`)}
        </Badge>
      </span>
    </Tooltip>
  );
}
