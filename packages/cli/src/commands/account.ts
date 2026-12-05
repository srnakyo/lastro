import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { currentServer, saveLogin, serverKey } from "../config/credentials";
import { findRoot, writeLink } from "../config/project";
import { browserLogin } from "../login/browser-login";
import { out } from "../output";

/** Where a Lastro server listens by default (docker/compose.prod.yml and the dev server). */
const DEFAULT_SERVER = "http://localhost:4317";

export function accountCommands(program: Command) {
  program
    .command("login")
    .description("connect this machine to a Lastro server: authorize it in the browser, once for every project")
    .option("--url <url>", "Lastro server (default: the last one, or http://localhost:4317)")
    .option("--token <token>", "a token created by hand in Settings, for CI or a machine without a browser")
    .option("--no-browser", "print the authorization link without opening the browser")
    .action(async (o: { url?: string; token?: string; browser: boolean }) => {
      const url = o.url ?? process.env.LASTRO_URL ?? currentServer() ?? DEFAULT_SERVER;
      if (!o.token) return browserLogin(url, { open: o.browser && process.env.LASTRO_NO_BROWSER !== "1", pollMs: Number(process.env.LASTRO_LOGIN_POLL_MS) || undefined });
      const me = await new LastroClient({ url, token: o.token }).get<{ kind: string; projectKey: string | null }>("/me");
      saveLogin(url, o.token, me.projectKey);
      const reach = me.projectKey ? `only for the ${me.projectKey} project` : "for every project";
      out.result({ server: serverKey(url), kind: me.kind, project: me.projectKey }, () => console.log(`logged in to ${serverKey(url)} with ${me.kind === "agent" ? "an agent" : "a person's"} token, ${reach}`));
    });

  program
    .command("link")
    .description("link this repository to a project on the server")
    .argument("<key>", "project key")
    .action(async (key: string) => {
      await new LastroClient().get(`/projects/${key}`);
      writeLink(findRoot(), key);
      out.result({ project: key }, () => console.log(`linked to ${key}`));
    });
}
