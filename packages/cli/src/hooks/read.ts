import { existsSync, readFileSync } from "node:fs";

/** A file's text, or null when it is not there. */
export const readDisk = (path: string): string | null => (existsSync(path) ? readFileSync(path, "utf8") : null);
