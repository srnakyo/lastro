import type { Dialect, HookInput } from "./types";

/** Claude Code: the runner's own terms. Codex reads and answers the same way (see codex.ts). */
export const claude: Dialect = {
  agent: "claude-code",
  workflowRef: (name) => `/lastro:${name}`,
  input: (raw) => raw as HookInput,
  context: (text) => ({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text } }),
  deny: (reason) => ({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } }),
  block: (reason) => ({ decision: "block", reason }),
  warn: (text) => ({ systemMessage: text }),
};
