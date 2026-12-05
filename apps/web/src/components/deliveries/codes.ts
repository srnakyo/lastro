/** The codes typed one per line (or separated by spaces or commas), upper-cased, without repeats. */
export const codesOf = (text: string) => [...new Set(text.split(/[\s,]+/).map((c) => c.trim().toUpperCase()).filter(Boolean))];
