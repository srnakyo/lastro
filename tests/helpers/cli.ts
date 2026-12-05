import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { handleApi } from "../../apps/web/src/api-lib";
import { run } from "./process";

const entry = fileURLToPath(new URL("../../packages/cli/src/index.ts", import.meta.url));

/**
 * The REST API on a free port, in this process: the CLI under test talks to it like to a real server. Stopping
 * does not wait for answers still pending: Bun's stop waits for every handler, and one whose client already gave
 * up would hold the test file's end.
 */
export function startApi() {
  const server = Bun.serve({ port: 0, fetch: (request) => (new URL(request.url).pathname.startsWith("/api/v1") ? handleApi(request) : new Response("not found", { status: 404 })) });
  return { url: `http://localhost:${server.port}`, stop: () => void server.stop(true) };
}

/** Runs `lastro <args>` in a folder, with no terminal attached and no stored login; stdin when given (a hook's JSON). */
export function lastro(args: string[], options: { cwd: string; url: string; token: string; env?: Record<string, string>; stdin?: string }) {
  return run("bun", [entry, ...args], {
    cwd: options.cwd,
    env: { PATH: process.env.PATH ?? "", HOME: options.cwd, XDG_CONFIG_HOME: join(options.cwd, ".config"), LASTRO_URL: options.url, LASTRO_TOKEN: options.token, ...options.env },
    stdin: options.stdin,
  });
}

export const tempRepo = () => mkdtempSync(join(tmpdir(), "lastro-cli-"));
