import { readFileSync } from "node:fs";
import type { Command } from "commander";
import { LastroClient } from "../api/client";
import { findRoot, linkedProject } from "../config/project";
import { out, table } from "../output";

const project = () => linkedProject(findRoot());

/** The Mermaid source from a file, or from standard input with "-". */
const readSource = (file: string) => readFileSync(file === "-" ? 0 : file, "utf8");

/** `lastro diagram`: the diagrams of the system being built, drawn in Mermaid and shown in the dashboard. */
export function diagramCommands(program: Command) {
  const diagram = program.command("diagram").description("diagrams of the system you build (architecture, main flows, data model), in Mermaid: the dev reads them in the dashboard");
  diagram
    .command("put")
    .description("create or replace a diagram; keep it current when the system changes")
    .argument("<slug>", "its name: lowercase letters, digits and hyphens, like architecture or send-flow")
    .requiredOption("--title <title>", "what it is, in a few words")
    .requiredOption("--file <path>", "the Mermaid source (flowchart, sequenceDiagram, erDiagram…), or - to read it from standard input")
    .option("--about <text>", "one or two lines: what it shows and when to read it")
    .action(async (slug: string, o: { title: string; file: string; about?: string }) => {
      await new LastroClient().request("PUT", `/projects/${project()}/diagrams/${slug}`, { title: o.title, about: o.about ?? null, source: readSource(o.file) });
      out.result({ slug, saved: true }, () => console.log(`diagram ${slug} saved: it shows on the Diagrams page, and lastro export writes it to .lastro/diagrams/${slug}.yml`));
    });
  diagram.command("list").description("the diagrams of the system").action(async () => {
    const items = await new LastroClient().get<{ slug: string; title: string; updatedAt: string }[]>(`/projects/${project()}/diagrams`);
    out.result(items, () => (items.length ? table(items.map((d) => [d.slug, d.title, d.updatedAt.slice(0, 10)])) : console.log("no diagram of the system yet: draw one with lastro diagram put")));
  });
  diagram.command("rm").description("remove a diagram").argument("<slug>").action(async (slug: string) => {
    await new LastroClient().request("DELETE", `/projects/${project()}/diagrams/${slug}`);
    out.result({ slug, removed: true }, () => console.log(`diagram ${slug} removed`));
  });
}
