import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

/** "51–100 of 2,697" with previous and next: long lists come one page at a time. */
export function Pager({ page, pages, size, total, onPage }: { page: number; pages: number; size: number; total: number; onPage: (page: number) => void }) {
  const { t, lang } = useI18n();
  if (total <= size) return null;
  const from = (page - 1) * size + 1;
  const to = Math.min(page * size, total);
  const n = (v: number) => v.toLocaleString(lang);
  return (
    <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-[12.5px] text-muted-foreground">
      <span className="tabular">{t("pager.range", { from: n(from), to: n(to), total: n(total) })}</span>
      <span className="flex items-center gap-1.5">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t("pager.previous")}>
          <ChevronLeft />
        </Button>
        <span className="tabular px-1">{t("pager.page", { page: n(page), pages: n(pages) })}</span>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t("pager.next")}>
          <ChevronRight />
        </Button>
      </span>
    </div>
  );
}
