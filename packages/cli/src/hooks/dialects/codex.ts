import { join } from "node:path";
import { afterPatch, parsePatch } from "../apply-patch";
import type { ToolCall } from "../guard";
import { readDisk } from "../read";
import { claude } from "./claude";
import type { Dialect, HookInput } from "./types";

/** Each file of an apply_patch call as a write of the file it leaves (null content when that cannot be told). */
function patchEdits(patch: string, cwd: string): ToolCall[] {
  return parsePatch(patch).flatMap((file) => {
    const content = afterPatch(file, readDisk(join(cwd, file.path)));
    const write = (path: string, text: string | null): ToolCall => ({ tool_name: "Write", tool_input: { file_path: path, ...(text === null ? {} : { content: text }) }, cwd });
    return file.moveTo ? [write(file.path, ""), write(file.moveTo, content)] : [write(file.path, content)];
  });
}

/**
 * OpenAI Codex: Claude Code's hook format, with one difference in the tools. A file edit is apply_patch, whose
 * command holds the patch text: each file it touches becomes an edit the guard and the touched files read.
 */
export const codex: Dialect = {
  ...claude,
  agent: "codex",
  workflowRef: (name) => `the Lastro ${name} workflow (the \`${name}\` prompt of the lastro MCP server)`,
  input: (raw) => {
    const input = raw as HookInput;
    if (input.tool_name !== "apply_patch") return input;
    const patch = typeof input.tool_input?.command === "string" ? input.tool_input.command : "";
    return { ...input, edits: patchEdits(patch, input.cwd ?? process.cwd()) };
  },
};
