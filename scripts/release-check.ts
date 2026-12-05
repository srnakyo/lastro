/**
 * The release workflow's first step: bun scripts/release-check.ts <tag> [notes file]
 * Fails unless every file says the tag's version and the CHANGELOG has its notes, which it writes for the release.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkRelease } from "./release/prepare";

const root = fileURLToPath(new URL("..", import.meta.url));
const [tag, out] = process.argv.slice(2);
const { version, notes } = checkRelease(root, tag);
if (out) writeFileSync(out, `${notes}\n`);
console.log(`Lastro ${version}: every version agrees, and the CHANGELOG has its notes`);
