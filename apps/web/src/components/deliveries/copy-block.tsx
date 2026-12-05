import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

/** A command to run, under its label, with a button that copies it. */
export function CopyBlock({ label, text }: { label: string; text: string }) {
  const { t } = useI18n();
  const copy = () => void navigator.clipboard.writeText(text).then(() => toast.success(t("dlv.merge.copied")));
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <Button size="sm" variant="ghost" onClick={copy} aria-label={`${t("dlv.merge.copy")}: ${label}`}>
          <Copy /> {t("dlv.merge.copy")}
        </Button>
      </div>
      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-md bg-muted px-3 py-2 font-mono text-[12px] leading-relaxed">{text}</pre>
    </div>
  );
}
