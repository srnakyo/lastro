/** Folders that hold code but name no part of the system: the module is the first folder below them. */
const CONTAINERS = new Set([
  "src", "source", "internal", "pkg", "lib", "libs", "app", "apps", "packages", "modules", "cmd", "backend", "front", "frontend",
  "server", "client", "web", "api", "components", "routes", "pages", "services", "main", "java", "kotlin", "python", "go", "ts",
]);

/** The part of the system a file belongs to: its first folder that is not a container (src, internal, packages…). */
export function fileModule(file: string): string | null {
  const dirs = file.replace(/\\/g, "/").replace(/^\.\//, "").split("/").slice(0, -1);
  return dirs.find((d) => !CONTAINERS.has(d.toLowerCase())) ?? dirs.at(-1) ?? null;
}

/**
 * The part of the system a document stands for, from a quote's anchor: "@2.3-trd-portal-do-cliente.md#login"
 * is "portal-do-cliente". For a requirement that touches no file yet.
 */
export function documentModule(anchor: string): string | null {
  const doc = anchor.replace(/^@/, "").split("#")[0]?.split("/").at(-1)?.replace(/\.[a-z0-9]+$/i, "") ?? "";
  const name = doc.replace(/^\d+(\.\d+)*[-_ ]+/, "").replace(/^(trd|prd|spec|rfc|adr)[-_ ]+/i, "");
  return name || null;
}

export interface ModuleInput {
  key: string;
  /** Modules the spec names (reach.modules): they win. */
  named?: unknown;
  touches: string[] | null;
  /** The anchor of its first quote: the document stands for the module while it touches no file. */
  origin?: string | null;
  /** When nothing else says it: the requirement's type. */
  fallback: string;
}

/**
 * The module of each requirement: the one its spec names, or else the most specific folder among the files it
 * touches, the one the fewest requirements of the project touch, so a layer every requirement goes through
 * (the HTTP server, the migrations) does not swallow them all; or else the document it was taken from; or else
 * its type.
 */
export function assignModules(items: ModuleInput[]): Map<string, string> {
  const candidates = new Map(items.map((i) => [i.key, (i.touches ?? []).map(fileModule).filter((m): m is string => m !== null)]));
  const spread = new Map<string, number>();
  for (const mods of candidates.values()) for (const m of new Set(mods)) spread.set(m, (spread.get(m) ?? 0) + 1);
  const out = new Map<string, string>();
  for (const item of items) {
    const named = Array.isArray(item.named) && typeof item.named[0] === "string" ? item.named[0] : null;
    const mods = candidates.get(item.key) ?? [];
    const files = (m: string) => mods.filter((x) => x === m).length;
    const best = [...new Set(mods)].sort((a, b) => (spread.get(a) ?? 0) - (spread.get(b) ?? 0) || files(b) - files(a) || a.localeCompare(b))[0];
    out.set(item.key, named ?? best ?? (item.origin ? documentModule(item.origin) : null) ?? item.fallback);
  }
  return out;
}
