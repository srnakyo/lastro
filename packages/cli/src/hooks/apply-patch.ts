/** One file an apply_patch call (Codex) touches: its path, what happens to it and, for an update, its hunks. */
export interface PatchFile {
  path: string;
  kind: "add" | "update" | "delete";
  moveTo: string | null;
  /** An added file's lines, or each hunk of an update as the lines it expects and the lines it leaves. */
  added: string[];
  hunks: { old: string[]; new: string[] }[];
}

const HEADER = /^\*\*\* (Add|Update|Delete) File: (.+)$/;

function hunkLine(file: PatchFile, line: string) {
  const hunk = file.hunks[file.hunks.length - 1];
  if (!hunk) return;
  const body = line.slice(1);
  if (line.startsWith("-") || line.startsWith(" ")) hunk.old.push(body);
  if (line.startsWith("+") || line.startsWith(" ")) hunk.new.push(body);
}

function bodyLine(file: PatchFile, line: string) {
  if (file.kind === "add") return void (line.startsWith("+") && file.added.push(line.slice(1)));
  if (line.startsWith("*** Move to: ")) return void (file.moveTo = line.slice("*** Move to: ".length).trim());
  if (line.startsWith("@@") || (file.hunks.length === 0 && line !== "*** End of File")) file.hunks.push({ old: [], new: [] });
  if (!line.startsWith("@@") && line !== "*** End of File") hunkLine(file, line);
}

/** The files of a patch in Codex's apply_patch format (*** Begin Patch ... *** End Patch). */
export function parsePatch(patch: string): PatchFile[] {
  const files: PatchFile[] = [];
  for (const line of patch.split(/\r?\n/)) {
    const header = HEADER.exec(line);
    if (header) {
      files.push({ path: (header[2] ?? "").trim(), kind: header[1]?.toLowerCase() as PatchFile["kind"], moveTo: null, added: [], hunks: [] });
      continue;
    }
    const file = files[files.length - 1];
    if (file && line !== "*** End Patch" && line !== "*** Begin Patch") bodyLine(file, line);
  }
  return files;
}

/** The file after the patch, or null when a hunk does not match it (the guard then decides without it). */
export function afterPatch(file: PatchFile, before: string | null): string | null {
  if (file.kind === "add") return `${file.added.join("\n")}\n`;
  if (file.kind === "delete") return "";
  if (before === null) return null;
  let text = before;
  for (const hunk of file.hunks) {
    const old = hunk.old.join("\n");
    if (!text.includes(old)) return null;
    text = text.replace(old, hunk.new.join("\n"));
  }
  return text;
}
