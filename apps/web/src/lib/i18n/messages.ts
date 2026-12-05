import { enBase } from "./en";
import { ptBRBase } from "./pt-BR";
import { specEn } from "./spec-en";
import { specPtBR } from "./spec-pt-BR";
import { settingsEn } from "./settings-en";
import { adminEn } from "./admin-en";
import { adminPtBR } from "./admin-pt-BR";
import { docsEn } from "./docs-en";
import { docsPtBR } from "./docs-pt-BR";
import { qualityEn } from "./quality-en";
import { qualityPtBR } from "./quality-pt-BR";
import { settingsPtBR } from "./settings-pt-BR";
import { helpEn } from "./help-en";
import { auditEn } from "./audit-en";
import { decisionsEn } from "./decisions-en";
import { reqlistEn } from "./reqlist-en";
import { testsEn } from "./tests-en";
import { testsPtBR } from "./tests-pt-BR";
import { reqlistPtBR } from "./reqlist-pt-BR";
import { decisionsPtBR } from "./decisions-pt-BR";
import { auditPtBR } from "./audit-pt-BR";
import { helpPtBR } from "./help-pt-BR";
import { deliveryEn } from "./delivery-en";
import { deliveryPtBR } from "./delivery-pt-BR";
import { projectsEn } from "./projects-en";
import { projectsPtBR } from "./projects-pt-BR";
import { deliveryLiveEn } from "./delivery-live-en";
import { deliveryLivePtBR } from "./delivery-live-pt-BR";
import { runningEn } from "./running-en";
import { runningPtBR } from "./running-pt-BR";

export const en = { ...enBase, ...specEn, ...settingsEn, ...qualityEn, ...docsEn, ...adminEn, ...helpEn, ...auditEn, ...decisionsEn, ...reqlistEn, ...testsEn, ...deliveryEn, ...projectsEn, ...deliveryLiveEn, ...runningEn };
export type MessageKey = keyof typeof en;
export const ptBR: Record<MessageKey, string> = { ...ptBRBase, ...specPtBR, ...settingsPtBR, ...qualityPtBR, ...docsPtBR, ...adminPtBR, ...helpPtBR, ...auditPtBR, ...decisionsPtBR, ...reqlistPtBR, ...testsPtBR, ...deliveryPtBR, ...projectsPtBR, ...deliveryLivePtBR, ...runningPtBR };

/** Turns a message key into text in the current language, filling its {placeholders}. */
export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;
