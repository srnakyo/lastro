import { queryOptions } from "@tanstack/react-query";
import { getDelivery, listDeliveries } from "@/fns/deliveries";

/** The panel follows the agent: while a delivery is open it reads it again every few seconds. */
const LIVE_MS = 4_000;

export const deliveriesQuery = (key: string) =>
  queryOptions({ queryKey: ["project", key, "deliveries"], queryFn: () => listDeliveries({ data: { key } }), refetchInterval: LIVE_MS });

export const deliveryQuery = (key: string, code: string) =>
  queryOptions({
    queryKey: ["project", key, "delivery", code],
    queryFn: () => getDelivery({ data: { key, code } }),
    refetchInterval: (q) => (q.state.data?.closedAt ? false : LIVE_MS),
  });

export type DeliverySummary = Awaited<ReturnType<typeof listDeliveries>>[number];
export type DeliveryDetail = Awaited<ReturnType<typeof getDelivery>>;
export type ScriptStep = DeliveryDetail["script"][number];
