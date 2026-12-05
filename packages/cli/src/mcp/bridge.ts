import { createInterface } from "node:readline";
import type { LastroClient } from "../api/client";
import { runVerify, type VerifyOutcome } from "../commands/verify-run";
import { HookState } from "../hooks/state";
import { VerifyQueue } from "./verify-queue";

interface Message {
  jsonrpc: "2.0";
  id?: string | number | null;
  method?: string;
  params?: { name?: string; arguments?: { code?: string; codes?: string[]; slow?: boolean; force?: boolean; reason?: string }; _meta?: Record<string, unknown> };
}

const VERSION_META = "io.modelcontextprotocol/protocolVersion";

const write = (value: unknown) => process.stdout.write(`${JSON.stringify(value)}\n`);

/**
 * Bridges an MCP client speaking stdio to the server's /api/mcp. lastro_verify runs here, on the
 * developer's machine, because it executes the project's commands.
 */
/** What one call gets back from a run: its own requirements, and which others ran with them. */
export function verifyAnswer(outcome: VerifyOutcome, codes: string[]) {
  const mine = (code: string | null | undefined) => codes.length === 0 || (code !== null && code !== undefined && codes.includes(code));
  const together = Object.keys(outcome.gates).filter((code) => !mine(code));
  return {
    runId: outcome.runId,
    status: outcome.status,
    ...(together.length ? { verifiedTogetherWith: together } : {}),
    ...(outcome.block && codes.length === 0 ? { whatChanged: outcome.block.codes.length ? outcome.block.codes : "nothing changed since the last verify", ...(outcome.block.shared.length ? { throughSharedFiles: outcome.block.shared } : {}) } : {}),
    ...(outcome.unchanged.some(mine) ? { unchangedSinceLastPass: outcome.unchanged.filter(mine) } : {}),
    ...(outcome.leftOut.length ? { slowTestsLeftOut: outcome.leftOut.map((t) => `${t.ref} (${t.seconds} s): last pass stands, slow: true runs it`) } : {}),
    ...(outcome.warnings.length ? { warnings: outcome.warnings } : {}),
    gates: Object.fromEntries(Object.entries(outcome.gates).filter(([code]) => mine(code))),
    stages: outcome.report.stages.filter((s) => mine(s.requirement)).map((s) => ({ requirement: s.requirement, stage: s.stage, condition: s.condition, status: s.status, output: s.status === "passed" ? "" : s.output.slice(-4000) })),
  };
}

export class McpBridge {
  private session: string | null = null;
  private readonly queue: VerifyQueue;

  constructor(
    private readonly client: LastroClient,
    private readonly root: string,
    private readonly project: string,
  ) {
    this.queue = new VerifyQueue((codes, options) => runVerify(this.client, this.root, this.project, codes, "agent", options));
  }

  start() {
    const rl = createInterface({ input: process.stdin });
    rl.on("line", (line) => {
      if (line.trim()) void this.handle(line);
    });
  }

  private async handle(line: string) {
    let message: Message;
    try {
      message = JSON.parse(line) as Message;
    } catch {
      return write({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } });
    }
    try {
      if (message.method === "tools/call" && message.params?.name === "lastro_verify") return write(await this.verify(message));
      if (message.method === "tools/call" && message.params?.name === "lastro_pause") new HookState(this.root).pause(message.params.arguments?.reason ?? "");
      const res = await this.client.mcp(this.project, message, this.session);
      this.session = res.session ?? this.session;
      if (res.status !== 202 && res.body) process.stdout.write(`${res.body.trim()}\n`);
    } catch (error) {
      if (message.id !== undefined) write({ jsonrpc: "2.0", id: message.id, error: { code: -32603, message: (error as Error).message } });
    }
  }

  private async verify(message: Message) {
    const args = message.params?.arguments ?? {};
    const codes = [...(args.codes ?? []), ...(args.code ? [args.code] : [])].map((c) => c.toUpperCase());
    // A request of MCP 2026-07-28 names its version in _meta, and its answer says it is complete.
    const modern = message.params?._meta?.[VERSION_META] !== undefined ? { resultType: "complete" } : {};
    try {
      const answer = verifyAnswer(await this.queue.request(codes, { slow: args.slow, force: args.force }), codes);
      return { jsonrpc: "2.0", id: message.id ?? null, result: { content: [{ type: "text", text: JSON.stringify(answer, null, 2) }], structuredContent: answer, ...modern } };
    } catch (error) {
      return { jsonrpc: "2.0", id: message.id ?? null, result: { content: [{ type: "text", text: (error as Error).message }], isError: true, ...modern } };
    }
  }
}
