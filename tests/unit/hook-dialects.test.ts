import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterPatch, parsePatch } from "../../packages/cli/src/hooks/apply-patch";
import { dialectOf } from "../../packages/cli/src/hooks/dialects";
import { guardToolCall } from "../../packages/cli/src/hooks/guard";

const PATCH = `*** Begin Patch
*** Update File: src/discount.ts
@@ export function price
-  return seats > 50 ? 0.9 : 1;
+  return seats >= 50 ? 0.92 : 1;
*** Add File: tests/seats.test.ts
+import { price } from "../src/discount";
+test("50 seats", () => expect(price(50)).toBe(0.92));
*** Delete File: old.ts
*** Update File: a.ts
*** Move to: b.ts
@@
-x
+y
*** End Patch`;

describe("a Codex patch read as edits (REQ-AGNT5)", () => {
  it("names each file, what happens to it and what it leaves", () => {
    const files = parsePatch(PATCH);
    expect(files.map((f) => [f.path, f.kind, f.moveTo])).toEqual([["src/discount.ts", "update", null], ["tests/seats.test.ts", "add", null], ["old.ts", "delete", null], ["a.ts", "update", "b.ts"]]);
    const [update, add, del] = files;
    expect(update && afterPatch(update, "export function price(seats) {\n  return seats > 50 ? 0.9 : 1;\n}\n")).toBe("export function price(seats) {\n  return seats >= 50 ? 0.92 : 1;\n}\n");
    expect(update && afterPatch(update, "something else\n")).toBeNull();
    expect(add && afterPatch(add, null)).toBe('import { price } from "../src/discount";\ntest("50 seats", () => expect(price(50)).toBe(0.92));\n');
    expect(del && afterPatch(del, "anything")).toBe("");
  });

  it("lets the guard refuse a patch to the .lastro/ export, and pass one to the code", () => {
    const root = mkdtempSync(join(tmpdir(), "lastro-codex-"));
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "src/discount.ts"), "export function price(seats) {\n  return seats > 50 ? 0.9 : 1;\n}\n");
    const codex = dialectOf("codex");
    const toExport = codex.input({ tool_name: "apply_patch", cwd: root, tool_input: { command: "*** Begin Patch\n*** Update File: .lastro/requirements/REQ-K7Q2M.yml\n@@\n-a\n+b\n*** End Patch" } });
    expect(toExport.edits?.map((e) => guardToolCall(e, root, []).allow)).toEqual([false]);
    const toCode = codex.input({ tool_name: "apply_patch", cwd: root, tool_input: { command: PATCH } });
    expect(toCode.edits?.map((e) => e.tool_input.file_path)).toEqual(["src/discount.ts", "tests/seats.test.ts", "old.ts", "a.ts", "b.ts"]);
    expect(toCode.edits?.[0]?.tool_input.content).toContain("0.92");
    expect(toCode.edits?.every((e) => guardToolCall(e, root, []).allow)).toBe(true);
  });
});

describe("each agent's hooks, in and out (REQ-AGNT5)", () => {
  it("reads Gemini CLI's and Cursor's tools as Claude Code's", () => {
    expect(dialectOf("gemini").input({ tool_name: "run_shell_command", tool_input: { command: "lastro req start REQ-K7Q2M" } })).toMatchObject({ tool_name: "Bash", tool_input: { command: "lastro req start REQ-K7Q2M" } });
    expect(dialectOf("gemini").input({ tool_name: "replace", tool_input: { file_path: "a.ts", old_string: "x", new_string: "y", expected_replacements: 3 } })).toMatchObject({ tool_name: "Edit", tool_input: { file_path: "a.ts", replace_all: true } });
    expect(dialectOf("gemini").input({ tool_name: "write_file", tool_input: { file_path: "a.ts", content: "z" } })).toMatchObject({ tool_name: "Write", tool_input: { file_path: "a.ts", content: "z" } });
    const shell = dialectOf("cursor").input({ conversation_id: "c-1", tool_name: "Shell", cwd: "/repo", tool_input: { command: "npm test", working_directory: "/repo/app" } });
    expect(shell).toMatchObject({ session_id: "c-1", cwd: "/repo/app", tool_name: "Bash", tool_input: { command: "npm test" } });
    expect(dialectOf("cursor").input({ conversation_id: "c-1", workspace_roots: ["/repo"], file_path: "/repo/src/a.ts", edits: [] })).toMatchObject({ cwd: "/repo", tool_name: "Write", tool_input: { file_path: "/repo/src/a.ts" } });
    expect(dialectOf("cursor").input({ tool_name: "Delete", tool_input: { path: "tests/a.test.ts" } })).toMatchObject({ tool_name: "Write", tool_input: { file_path: "tests/a.test.ts", content: "" } });
  });

  it("answers each agent in its own format: context, a refusal, a stop held back and a warning", () => {
    const answers = (name: string) => {
      const d = dialectOf(name);
      return [d.context("ctx"), d.deny("no"), d.block("missing"), d.warn("red")];
    };
    expect(answers("claude")).toEqual([
      { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "ctx" } },
      { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "no" } },
      { decision: "block", reason: "missing" },
      { systemMessage: "red" },
    ]);
    expect(answers("codex")).toEqual(answers("claude"));
    expect(answers("gemini")).toEqual([{ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "ctx" } }, { decision: "deny", reason: "no" }, { decision: "deny", reason: "missing" }, { systemMessage: "red" }]);
    expect(answers("cursor")).toEqual([{ additional_context: "ctx" }, { permission: "deny", user_message: "no", agent_message: "no" }, { followup_message: "missing" }, null]);
    expect(() => dialectOf("vim")).toThrow("unknown agent vim");
  });
});
