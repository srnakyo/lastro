import { resolve } from "node:path";
import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { isLocal } from "../api/offline";
import { readCredentials, saveServerStart, serverStart } from "../config/credentials";
import { findRoot } from "../config/project";
import { Outbox } from "./outbox";
import { out } from "../output";

/** The server this machine is logged in to. */
function currentUrl(): string {
  const credentials = readCredentials();
  if (!credentials) throw new Error("not logged in: run `lastro login`");
  return credentials.url;
}

/** `lastro autostart` and `lastro sync`: keep working while the server this machine runs goes down and comes back. */
export function serverCommands(program: Command) {
  program
    .command("autostart")
    .description("tell the CLI how to start the Lastro server this machine runs: found down, it is started again (the session start starts it, a command waits for it)")
    .argument("[command]", "the command that starts it, e.g. \"bun run start\"")
    .option("--cwd <dir>", "where the command runs (default: here)")
    .option("--off", "forget it: a server found down is only reported")
    .action((command: string | undefined, o: { cwd?: string; off?: boolean }) => {
      const url = currentUrl();
      if (o.off) {
        saveServerStart(url, null);
        return out.result({ server: url, start: null }, () => console.log(`${url}: not started by the CLI any more`));
      }
      if (!command) {
        const start = serverStart(url);
        return out.result({ server: url, start: start ?? null }, () => console.log(start ? `${url} starts with \`${start.command}\` in ${start.cwd}` : `${url}: no start command (lastro autostart "<command>" --cwd <dir>)`));
      }
      if (!isLocal(url)) throw new Error(`${url} does not run on this machine: only a local server can be started`);
      const start = { command, cwd: resolve(o.cwd ?? process.cwd()) };
      saveServerStart(url, start);
      out.result({ server: url, start }, () => console.log(`${url}: found down, the CLI starts it with \`${command}\``));
    });

  program
    .command("sync")
    .description("send the runs a verify kept while the server was down")
    .action(async () => {
      const outbox = new Outbox(findRoot());
      if (outbox.pending().length === 0) return out.result({ sent: 0, left: 0 }, () => console.log("nothing kept: every run is on the server"));
      const { sent, left } = await outbox.flush(new LastroClient());
      out.result({ sent, left }, () => console.log(left ? `sent ${sent}; ${left} still kept (the server is down again)` : `sent ${sent} kept run${sent === 1 ? "" : "s"}`));
    });
}
