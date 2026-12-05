/** The command an agent runs for one of Lastro's hooks: Claude Code's is the default dialect. */
export const hookCommand = (event: string, agent: string) => `lastro hook ${event}${agent === "claude" ? "" : ` --agent ${agent}`}`;

/** Lastro's MCP server, through the CLI's bridge: lastro_verify runs the project's tests on this machine. */
export const MCP_COMMAND = { command: "lastro", args: ["mcp"] };

/** A verify runs the project's tests: an agent's default tool timeout (a minute, ten) would cut it. */
export const VERIFY_TIMEOUT_SECONDS = 1800;
