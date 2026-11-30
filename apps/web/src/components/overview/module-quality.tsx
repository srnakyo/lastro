import { useState } from "react";
import { TitleWithHelp } from "@/components/help-hint";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n";
import { StackedBar } from "./stacked-bar";

export interface ModuleRow {
  name: string;
  requirements: number;
  done: number;
  doing: number;
  specified: number;
  captured: number;
}

const SHOWN = 10;

/** Progress of each part of the system (the folders its requirements touch), the biggest first. */
export function ModuleQuality({ modules }: { modules: ModuleRow[] }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const shown = all ? modules : modules.slice(0, SHOWN);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <TitleWithHelp title={t("overview.modules")} help={t("overview.modules.help")} />
        </CardTitle>
        <span className="tabular text-[12.5px] text-muted-foreground">{modules.length}</span>
      </CardHeader>
      <CardContent className="grid gap-3.5">
        {shown.map((m) => (
          <div key={m.name}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="truncate text-[13px] font-medium">{m.name}</span>
              <span className="tabular shrink-0 text-[12px] text-muted-foreground">
                {t("overview.modules.done", { done: m.done, total: m.requirements })} · {Math.round((m.done / m.requirements) * 100)}%
              </span>
            </div>
            <StackedBar parts={m} total={m.requirements} label={t("overview.modules.done", { done: m.done, total: m.requirements })} />
          </div>
        ))}
        {modules.length > SHOWN && (
          <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setAll(!all)}>
            {all ? t("overview.modules.fewer") : t("overview.modules.all", { n: modules.length })}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
