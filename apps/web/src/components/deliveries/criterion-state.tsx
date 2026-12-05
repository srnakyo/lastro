import { Check, Circle, CircleDot } from "lucide-react";
import type { ScriptStep } from "@/hooks/delivery-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const ICONS = { done: Check, working: CircleDot, open: Circle } as const;
const TONES = { done: "text-success", working: "text-primary", open: "text-muted-foreground" } as const;

/** How far a criterion is by its tests: ✓ passing, ● in progress, ○ no test yet. */
export function CriterionState({ state, className }: { state: ScriptStep["state"]; className?: string }) {
  const { t } = useI18n();
  const Icon = ICONS[state];
  return (
    <span className={cn("inline-grid size-4 shrink-0 place-items-center", TONES[state], className)} title={t(`dlv.crit.${state}`)} role="img" aria-label={t(`dlv.crit.${state}`)}>
      <Icon className={state === "done" ? "size-3.5" : "size-3"} strokeWidth={state === "done" ? 3 : 2.5} />
    </span>
  );
}
