import { Progress } from "@/components/ui/progress";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** How far the whole delivery is: the percentage of all stages together and the stage it is on. */
export function OverallProgress({ progress, rejected, className }: { progress: DeliveryDetail["progress"]; rejected?: boolean; className?: string }) {
  const { t } = useI18n();
  return (
    <div className={cn("grid gap-1.5", className)}>
      <p className="flex items-baseline justify-between gap-3 text-[12px]">
        <span className="font-semibold uppercase tracking-wide text-muted-foreground">{t("dlv.overall")}</span>
        <span className="tabular-nums text-muted-foreground">
          {t("dlv.overall.step", progress)} · <span className="font-semibold text-foreground">{progress.percent}%</span>
        </span>
      </p>
      <Progress value={progress.percent} tone={progress.percent === 100 ? "success" : rejected ? "danger" : "primary"} />
    </div>
  );
}
