import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface PagerProps {
  page: number;
  pages: number;
  size: number;
  total: number;
  onPage: (page: number) => void;
  /** The page sizes to choose from; without them the size is fixed. */
  sizes?: readonly number[];
  onSize?: (size: number) => void;
  className?: string;
}

/** "Per page": the sizes offered, the current one among them even when it came from the address. */
function SizeSelect({ size, sizes, onSize }: { size: number; sizes: readonly number[]; onSize: (size: number) => void }) {
  const { t } = useI18n();
  const options = [...new Set([...sizes, size])].sort((a, b) => a - b);
  return (
    <label className="flex items-center gap-2">
      <span className="hidden sm:inline">{t("pager.size")}</span>
      <Select value={size} onChange={(e) => onSize(Number(e.target.value))} aria-label={t("pager.size")} className="w-[72px] [&_select]:h-8 [&_select]:text-[12.5px]">
        {options.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </Select>
    </label>
  );
}

/** "51–100 of 2,697" with previous and next: long lists come one page at a time. */
export function Pager({ page, pages, size, total, onPage, sizes, onSize, className }: PagerProps) {
  const { t, lang } = useI18n();
  const choosable = sizes && onSize;
  if (total <= (choosable ? Math.min(...sizes, size) : size)) return null;
  const from = (page - 1) * size + 1;
  const to = Math.min(page * size, total);
  const n = (v: number) => v.toLocaleString(lang);
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-[12.5px] text-muted-foreground", className)}>
      <span className="flex items-center gap-4">
        <span className="tabular">{t("pager.range", { from: n(from), to: n(to), total: n(total) })}</span>
        {choosable && <SizeSelect size={size} sizes={sizes} onSize={onSize} />}
      </span>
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
