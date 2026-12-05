import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** A file that carries Lastro's version: how to read it and how to write a new one. */
export interface VersionFile {
  path: string;
  read: (content: string) => string | null;
  write: (content: string, version: string) => string;
}

const CONSTANT = /export const LASTRO_VERSION = "([^"]+)";/;

const jsonField = (path: string, get: (data: Record<string, unknown>) => unknown, set: (data: Record<string, unknown>, version: string) => void): VersionFile => ({
  path,
  read: (content) => {
    const value = get(JSON.parse(content) as Record<string, unknown>);
    return typeof value === "string" ? value : null;
  },
  write: (content, version) => {
    const data = JSON.parse(content) as Record<string, unknown>;
    set(data, version);
    return `${JSON.stringify(data, null, 2)}\n`;
  },
});

/** Every place the version is written: they move together, and a test holds them equal. */
export const VERSION_FILES: VersionFile[] = [
  { path: "packages/shared/src/version.ts", read: (c) => CONSTANT.exec(c)?.[1] ?? null, write: (c, v) => c.replace(CONSTANT, `export const LASTRO_VERSION = "${v}";`) },
  jsonField("packages/cli/package.json", (d) => d.version, (d, v) => (d.version = v)),
  jsonField("packages/adapters/claude-code/.claude-plugin/plugin.json", (d) => d.version, (d, v) => (d.version = v)),
  // The registry entry says the version twice: the server's and its npm package's.
  jsonField(
    "server.json",
    (d) => {
      const npm = (d.packages as { version?: string }[] | undefined)?.[0]?.version;
      return d.version === npm ? (d.version as string) : `${String(d.version)} (its npm package says ${String(npm)})`;
    },
    (d, v) => {
      d.version = v;
      for (const pkg of d.packages as { version?: string }[]) pkg.version = v;
    },
  ),
];

/** The version each file says, by path. */
export function versionsIn(root: string): Record<string, string | null> {
  return Object.fromEntries(VERSION_FILES.map((f) => [f.path, f.read(readFileSync(join(root, f.path), "utf8"))]));
}

export function writeVersion(root: string, version: string) {
  for (const file of VERSION_FILES) {
    const path = join(root, file.path);
    writeFileSync(path, file.write(readFileSync(path, "utf8"), version));
  }
}
