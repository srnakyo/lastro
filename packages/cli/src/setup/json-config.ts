/** An agent's JSON settings, read leniently: a missing or empty file is an empty object, a broken one is refused. */
export function readJsonObject(path: string, content: string | null): Record<string, unknown> {
  if (content === null || content.trim() === "") return {};
  const parsed: unknown = JSON.parse(content);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error(`${path} is not a JSON object: fix it, then run lastro setup again`);
  return parsed as Record<string, unknown>;
}

const isLastro = (entry: unknown) => JSON.stringify(entry).includes('"lastro hook ');

/**
 * The hooks map with Lastro's entries in place: an earlier run's are replaced, the person's own hooks stay, and
 * an event Lastro does not use is left as it was.
 */
export function withHooks(existing: unknown, ours: Record<string, unknown[]>): Record<string, unknown[]> {
  const before = typeof existing === "object" && existing !== null ? (existing as Record<string, unknown>) : {};
  const hooks: Record<string, unknown[]> = Object.fromEntries(
    Object.entries(before)
      .map(([event, entries]) => [event, (Array.isArray(entries) ? entries : []).filter((entry) => !isLastro(entry))] as const)
      .filter(([, kept]) => kept.length > 0),
  );
  for (const [event, entries] of Object.entries(ours)) hooks[event] = [...(hooks[event] ?? []), ...entries];
  return hooks;
}

/** The MCP servers map with Lastro's in place, the others as they were. */
export function withMcpServer(existing: unknown, server: Record<string, unknown>): Record<string, unknown> {
  const servers = typeof existing === "object" && existing !== null ? (existing as Record<string, unknown>) : {};
  return { ...servers, lastro: server };
}

export const jsonText = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
