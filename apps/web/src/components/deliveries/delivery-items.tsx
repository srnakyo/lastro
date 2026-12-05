import type { RequirementStatus } from "@lastro/shared";
import { Link } from "@tanstack/react-router";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { FormDialog } from "@/components/common/form-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useDeliveryAction } from "@/hooks/use-delivery-action";
import { useI18n } from "@/lib/i18n";
import { codesOf } from "./codes";

type Item = DeliveryDetail["items"][number];

/** Adds requirements already written to the delivery, by code. */
function AddItems({ projectKey, code }: { projectKey: string; code: string }) {
  const { t } = useI18n();
  const { act } = useDeliveryAction(projectKey, code);
  const [text, setText] = useState("");
  const codes = codesOf(text);
  return (
    <FormDialog trigger={<Button size="sm" variant="outline"><Plus /> {t("dlv.items.add")}</Button>} title={t("dlv.items.add")} description={t("dlv.items.add.body")} submitLabel={t("dlv.items.add")} disabled={codes.length === 0} onSubmit={async () => {
      const done = await act({ action: "items", input: { add: codes, remove: [] } });
      if (done) setText("");
      return done;
    }}>
      <label className="grid gap-1.5 text-[13px] font-medium">
        {t("dlv.items.codes")}
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={"REQ-AB12C\nREQ-DE34F"} className="font-mono" />
      </label>
    </FormDialog>
  );
}

/** One requirement of the delivery: its status, its revision, its wave, and taking it out. */
function ItemRow({ projectKey, code, item }: { projectKey: string; code: string; item: Item }) {
  const { t } = useI18n();
  const { act } = useDeliveryAction(projectKey, code);
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <Link to="/projects/$key/requirements/$code" params={{ key: projectKey, code: item.code }} className="font-mono text-[12px] font-medium text-primary hover:underline">
          {item.code}
        </Link>
        <p className="truncate text-[13.5px]">{item.title}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
        {item.revision > 1 && <Badge tone="info">{t("dlv.items.revision", { n: item.revision })}</Badge>}
        {item.wave > 0 && <Badge>{t("dlv.waves.wave", { n: item.wave })}</Badge>}
        <StatusBadge status={item.status as RequirementStatus} />
        <ConfirmDialog
          trigger={<Button size="icon" variant="ghost" className="size-8" aria-label={t("dlv.items.remove", { code: item.code })}><X /></Button>}
          title={t("dlv.items.remove.title", { code: item.code })}
          description={t("dlv.items.remove.body")}
          confirmLabel={t("dlv.items.remove", { code: item.code })}
          onConfirm={() => act({ action: "items", input: { add: [], remove: [item.code] } })}
        />
      </div>
    </li>
  );
}

/** The requirements the delivery builds. */
export function DeliveryItems({ projectKey, code, items, closed }: { projectKey: string; code: string; items: Item[]; closed: boolean }) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dlv.items.title")} · {items.length}</CardTitle>
        {!closed && <AddItems projectKey={projectKey} code={code} />}
      </CardHeader>
      {items.length === 0 ? (
        <p className="px-5 py-4 text-[13px] text-muted-foreground">{t("dlv.items.empty")}</p>
      ) : (
        <ul className="divide-y px-5">
          {items.map((i) => (
            <ItemRow key={i.code} projectKey={projectKey} code={code} item={i} />
          ))}
        </ul>
      )}
    </Card>
  );
}
