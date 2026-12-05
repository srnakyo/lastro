import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { snapshotSchema, starterProjectConfig, type Snapshot } from "@lastro/shared";
import { readSnapshot, writeSnapshot } from "@lastro/snapshot";
import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { linkedProject } from "../config/project";
import { out } from "../output";

/** The git repository's root, or the current folder outside git. */
function repositoryRoot(): string {
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return process.cwd();
  }
}

/** Adds .lastro/.out/ (runs, reports, hook state) to .gitignore once. */
function ignoreOutput(root: string) {
  const file = join(root, ".gitignore");
  const current = existsSync(file) ? readFileSync(file, "utf8") : "";
  if (current.split("\n").some((line) => line.trim() === ".lastro/.out/")) return;
  appendFileSync(file, `${current && !current.endsWith("\n") ? "\n" : ""}.lastro/.out/\n`);
}

const exists = (client: LastroClient, key: string) => client.get(`/projects/${key}`).then(() => true, () => false);

/**
 * A repository that came with its .lastro/ (a clone, an example) and whose project this server does not have:
 * the project is created here and the folder's .lastro/ is imported into it, as it is.
 */
async function adopt(client: LastroClient, root: string, name: string | undefined) {
  const key = linkedProject(root);
  if (await exists(client, key)) return out.result({ project: key, root, created: false, alreadyInitialized: true }, () => console.log(`already initialized: .lastro/lastro.yml is linked to ${key}`));
  const snapshot = await readSnapshot(root);
  await client.post("/projects", { key, name: name ?? key, config: snapshot.config });
  await client.post(`/projects/${key}/import`, snapshot);
  ignoreOutput(root);
  out.result({ project: key, root, created: true, alreadyInitialized: false, imported: true }, () => console.log(`created project ${key} from the .lastro/ in ${root}`));
}

export function initCommand(program: Command) {
  program
    .command("init")
    .description("create the project on the server and write the first .lastro/ export at the repository root (a repository that has its .lastro/ already: create its project here from it)")
    .argument("[key]", "project key: lowercase letters, digits and hyphens (default: the folder name)")
    .option("--name <name>", "project name")
    .action(async (key: string | undefined, o: { name?: string }) => {
      const root = repositoryRoot();
      const client = new LastroClient();
      if (existsSync(join(root, ".lastro", "lastro.yml"))) return adopt(client, root, o.name);
      const project = key ?? basename(root).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
      const existing = await exists(client, project);
      // An agent creates it too: the server then uses the strict start whatever config is sent.
      if (!existing) await client.post("/projects", { key: project, name: o.name ?? project, config: starterProjectConfig(project) });
      const snapshot = snapshotSchema.parse(await client.get<Snapshot>(`/projects/${project}/export`));
      writeSnapshot(root, { ...snapshot, config: { ...snapshot.config, server: { ...snapshot.config.server, project } } });
      ignoreOutput(root);
      out.result({ project, root, created: !existing, alreadyInitialized: false }, () => console.log(`${existing ? "linked to the existing project" : "created project"} ${project} and wrote .lastro/ in ${root}`));
    });
}
