import { claude } from "./claude";
import { codex } from "./codex";
import { cursor } from "./cursor";
import { gemini } from "./gemini";
import type { Dialect } from "./types";

export type { Dialect, HookInput } from "./types";

/** The agents whose hooks Lastro speaks, by the name `lastro hook --agent` takes. */
export const DIALECTS: Record<string, Dialect> = { claude, codex, gemini, cursor };
export const DIALECT_NAMES = Object.keys(DIALECTS);

export function dialectOf(name: string): Dialect {
  const dialect = DIALECTS[name];
  if (!dialect) throw new Error(`unknown agent ${name}: use one of ${DIALECT_NAMES.join(", ")}`);
  return dialect;
}
