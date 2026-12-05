/** Lastro's version: the CLI, the server with its API and MCP endpoint, and the Claude Code plugin ship under it together. `bun scripts/release.ts <version>` sets it everywhere. */
export const LASTRO_VERSION = "0.19.0";

/** The header every answer of the API carries, so a CLI knows which Lastro it talks to. */
export const VERSION_HEADER = "x-lastro-version";

const parts = (version: string) => version.replace(/^v/, "").split(/[.-]/).slice(0, 3).map((n) => Number.parseInt(n, 10) || 0);

/** Orders two versions: negative when a is older, positive when newer, 0 when the same release. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

/** Whether two versions speak the same API: the same major, and while the major is 0, the same minor too. */
export function sameSeries(a: string, b: string): boolean {
  const [x, y] = [parts(a), parts(b)];
  return x[0] === y[0] && (x[0] !== 0 || x[1] === y[1]);
}
