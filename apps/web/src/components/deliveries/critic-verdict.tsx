import { Check, Loader2, Undo2, X } from "lucide-react";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Critique = DeliveryDetail["critiques"][number];

/** A critic's verdict in words: reading, ok (or "came back · ok" after asking for changes), or changes asked. */
export function CriticVerdict({ critique }: { critique: Critique }) {
  const { t } = useI18n();
  const { verdict, returned } = critique;
  const Icon = verdict === "running" ? Loader2 : verdict === "ok" ? (returned ? Undo2 : Check) : X;
  return (
    <span className={cn("inline-flex items-center gap-1 text-[12px] font-medium", verdict === "ok" ? "text-success" : verdict === "changes" ? "text-destructive" : "text-primary")}>
      <Icon className={cn("size-3.5", verdict === "running" && "animate-spin motion-reduce:animate-none")} strokeWidth={2.5} />
      {verdict === "ok" && returned ? t("dlv.critic.returned") : t(`dlv.critic.${verdict}`)}
    </span>
  );
}
