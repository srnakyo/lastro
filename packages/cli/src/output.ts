/** Prints rows as aligned columns. */
export function table(rows: string[][]) {
  if (rows.length === 0) return;
  const widths = rows[0]?.map((_, i) => Math.max(...rows.map((r) => (r[i] ?? "").length))) ?? [];
  for (const row of rows) console.log(row.map((cell, i) => cell.padEnd(widths[i] ?? 0)).join("  ").trimEnd());
}

export const json = (value: unknown) => console.log(JSON.stringify(value, null, 2));

/**
 * How a command answers: text for a person, or, with --json, one JSON value on stdout for scripts and agents.
 * Every command gives its result through it, so --json means the same everywhere.
 */
class Output {
  /** Text for a person until the command line asks for --json. */
  constructor(private jsonMode = false) {}

  useJson(on: boolean) {
    this.jsonMode = on;
  }

  get isJson() {
    return this.jsonMode;
  }

  /** The command's result: printed as JSON with --json; otherwise `text` prints it for a person. */
  result(value: unknown, text: () => void) {
    if (this.jsonMode) json(value);
    else text();
  }

  /** A line for a person as the work goes on: with --json only the result is printed. */
  say(line: string) {
    if (!this.jsonMode) console.log(line);
  }

  /** Text for a person as the work goes on: nothing with --json. */
  text(print: () => void) {
    if (!this.jsonMode) print();
  }

  /** The result of a command that already said its text as it went: printed only with --json. */
  data(value: unknown) {
    if (this.jsonMode) json(value);
  }
}

export const out = new Output();

/** The brand in text mode: the symbol as U+25D2 (circle with lower half black) and the name, in the terminal's own font. */
export const signature = (command: string) => out.say(`◒ lastro ${command}\n`);
