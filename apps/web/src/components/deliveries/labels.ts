import type { DeliveryStage } from "@lastro/shared";
import type { MessageKey, Translate } from "@/lib/i18n";

/** A stage's name. */
export const stageLabel = (t: Translate, stage: DeliveryStage | string) => t(`dlv.stage.${stage}` as MessageKey);

/** What a stage is for. */
export const stageHelp = (t: Translate, stage: DeliveryStage | string) => t(`dlv.stage.${stage}.help` as MessageKey);

/** One condition of a stage, in words: "REQ-AB12C AC-1 checked on the local build". */
export const conditionLabel = (t: Translate, c: { key: string; detail?: string }) => t(`dlv.cond.${c.key}` as MessageKey, { detail: c.detail ?? "" });

/** Who did it: the agent, a person or Lastro itself. */
export const byLabel = (t: Translate, actorType: string) => t(`dlv.by.${actorType === "agent" || actorType === "user" ? actorType : "system"}` as MessageKey);

/** A percentage of a done/total pair; a stage with nothing to do counts as done. */
export const percentOf = (p: { done: number; total: number }) => (p.total === 0 ? 100 : Math.round((p.done / p.total) * 100));
