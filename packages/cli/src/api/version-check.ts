import { compareVersions, LASTRO_VERSION, sameSeries, VERSION_HEADER } from "@lastro/shared";

/** What to tell when the CLI and the server are not of the same series; null when they are, or the server does not say. */
export function versionWarning(server: string | null, cli: string = LASTRO_VERSION): string | null {
  if (!server || sameSeries(server, cli)) return null;
  return compareVersions(server, cli) > 0
    ? `lastro: this CLI is ${cli} and the server runs ${server}: update the CLI (npm install -g @nakyo/lastro@${server})`
    : `lastro: this CLI is ${cli} and the server runs ${server}, an older Lastro: update the server (docker compose pull && docker compose up -d)`;
}

/** Warns once per command, on stderr, so a hook's or a --json answer on stdout stays clean. */
export class VersionCheck {
  private warned = false;

  constructor(private readonly write: (line: string) => void = (line) => process.stderr.write(`${line}\n`)) {}

  see(response: Response) {
    if (this.warned) return;
    const warning = versionWarning(response.headers.get(VERSION_HEADER));
    if (!warning) return;
    this.warned = true;
    this.write(warning);
  }
}

/** One check for the whole command: every request of the CLI answers to it. */
export const versionCheck = new VersionCheck();
