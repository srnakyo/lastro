const header = (line: string) => /^\s*\[\[?\s*([^\]]+?)\s*\]\]?\s*(#.*)?$/.exec(line)?.[1] ?? null;

/**
 * A TOML file with one table (and its sub-tables) replaced by `body`, or added at the end. Only that table
 * changes: comments and every other table stay as they were.
 */
export function withTomlTable(content: string | null, table: string, body: string): string {
  const lines = (content ?? "").split("\n");
  const ours = (name: string | null) => name !== null && (name === table || name.startsWith(`${table}.`));
  const start = lines.findIndex((line) => ours(header(line)));
  const block = body.trimEnd().split("\n");
  if (start < 0) {
    const text = (content ?? "").trimEnd();
    return `${text ? `${text}\n\n` : ""}${block.join("\n")}\n`;
  }
  let end = start + 1;
  while (end < lines.length && (header(lines[end] ?? "") === null || ours(header(lines[end] ?? "")))) end++;
  // Blank lines before the next table belong to the space between tables, not to ours.
  while (end > start + 1 && (lines[end - 1] ?? "").trim() === "") end--;
  return [...lines.slice(0, start), ...block, ...lines.slice(end)].join("\n");
}
