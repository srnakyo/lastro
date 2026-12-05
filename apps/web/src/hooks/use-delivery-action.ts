import { deliveryAction, type DeliveryAction } from "@/fns/deliveries";
import { useI18n } from "@/lib/i18n";
import { useAction } from "./use-action";

/** Runs one action on a delivery (move on, go back, check a step, a verdict…) and refreshes the panel. */
export function useDeliveryAction(projectKey: string, code: string) {
  const { t } = useI18n();
  const { run, pending } = useAction(projectKey);
  const act = (action: DeliveryAction) => run(() => deliveryAction({ data: { key: projectKey, code, ...action } }), t("action.done"));
  return { act, pending };
}
