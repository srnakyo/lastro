import { queryOptions } from "@tanstack/react-query";
import { listRunning } from "@/fns/running";

/** What runs now changes while the agents work: read again every few seconds. */
const LIVE_MS = 5_000;

export const runningQuery = () => queryOptions({ queryKey: ["running"], queryFn: () => listRunning(), refetchInterval: LIVE_MS });

export type RunningNowData = Awaited<ReturnType<typeof listRunning>>;
export type RunningProject = RunningNowData["projects"][number];
export type RunningMachine = RunningNowData["machines"][number];
