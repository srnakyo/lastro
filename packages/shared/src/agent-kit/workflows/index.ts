import { build } from "./build";
import { intake } from "./intake";
import { report } from "./report";
import { spec } from "./spec";
import { start } from "./start";
import { triage } from "./triage";
import type { Workflow } from "./types";

export * from "./types";

/** The workflows, in the order a project meets them. */
export const WORKFLOWS: readonly Workflow[] = [start, intake, spec, build, report, triage];
