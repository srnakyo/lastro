import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { runningQuery } from "@/hooks/running-queries";
import { useI18n } from "@/lib/i18n";
import { DockPanel } from "./dock-panel";
import { DockTab } from "./dock-tab";
import { useDismissed } from "./use-dismissed";

/**
 * The projects running now, as tabs floating at the bottom right of every screen: the latest at the right, the
 * others stacking to the left. A tab opens the project's delivery now; a cross hides it until its agents move again.
 */
export function RunningDock() {
  const { t } = useI18n();
  const { data } = useQuery(runningQuery());
  const { dismiss, hidden } = useDismissed();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const projects = (data?.projects ?? []).filter((p) => !hidden(p.key, p.lastEventAt));
  if (projects.length === 0) return null;
  const opened = projects.find((p) => p.key === openKey) ?? null;
  return (
    <>
      {/* Room at the end of the page, so the dock never covers its last line. */}
      <div className="h-14" aria-hidden />
      <aside className="pointer-events-none fixed right-4 bottom-4 left-4 z-40 flex flex-col items-end gap-2" aria-label={t("run.dock")}>
        {opened && (
          <div className="pointer-events-auto">
            <DockPanel project={opened} machines={data?.machines ?? []} onClose={() => setOpenKey(null)} />
          </div>
        )}
        <div className="pointer-events-none flex max-w-full flex-row-reverse gap-2 overflow-x-auto p-0.5 [&>*]:pointer-events-auto">
          {projects.map((p) => (
            <DockTab
              key={p.key}
              project={p}
              open={p.key === openKey}
              onToggle={() => setOpenKey(openKey === p.key ? null : p.key)}
              onDismiss={() => {
                dismiss(p.key, p.lastEventAt);
                if (openKey === p.key) setOpenKey(null);
              }}
            />
          ))}
        </div>
      </aside>
    </>
  );
}
