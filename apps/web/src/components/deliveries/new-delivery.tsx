import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { FormDialog } from "@/components/common/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createDelivery } from "@/fns/deliveries";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n";
import { codesOf } from "./codes";

/** Creates a delivery from the panel and opens it. */
export function NewDelivery({ projectKey }: { projectKey: string }) {
  const { t } = useI18n();
  const { run } = useAction(projectKey);
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [codes, setCodes] = useState("");
  async function submit() {
    const input = { title: title.trim(), goal: goal.trim() || undefined, requirements: codesOf(codes), answers: [] };
    const created = await run(() => createDelivery({ data: { key: projectKey, input } }));
    if (created) await navigate({ to: "/projects/$key/deliveries/$code", params: { key: projectKey, code: created.code } });
    return created;
  }
  return (
    <FormDialog trigger={<Button><Plus /> {t("dlv.new")}</Button>} title={t("dlv.new")} description={t("dlv.new.body")} submitLabel={t("dlv.new")} disabled={title.trim() === ""} onSubmit={submit}>
      <label className="grid gap-1.5 text-[13px] font-medium">
        {t("dlv.new.name")}
        <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </label>
      <label className="grid gap-1.5 text-[13px] font-medium">
        {t("dlv.new.goal")}
        <Textarea value={goal} onChange={(e) => setGoal(e.target.value)} rows={3} />
      </label>
      <label className="grid gap-1.5 text-[13px] font-medium">
        {t("dlv.new.requirements")}
        <Textarea value={codes} onChange={(e) => setCodes(e.target.value)} rows={3} className="font-mono" placeholder="REQ-AB12C" />
      </label>
    </FormDialog>
  );
}
