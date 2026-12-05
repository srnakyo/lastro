import { placeGuidance } from "@lastro/shared";
import { readRepoFile, type FileChange } from "./changes";

/** The agent's instructions file with Lastro's marked section in place (AGENTS.md, CLAUDE.md, GEMINI.md). */
export const instructionsFile = (root: string, path: string): FileChange => ({ path, content: placeGuidance(readRepoFile(root, path) ?? "") });
