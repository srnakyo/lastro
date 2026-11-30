import { z } from "zod";

/** A diagram of the system being built, drawn by the agent in Mermaid (architecture, a main flow, the data model). */
export const systemDiagramInputSchema = z.object({
  /** Its name in the URL and in .lastro/diagrams/<slug>.yml: lowercase letters, digits and hyphens. */
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "lowercase letters, digits and hyphens, like architecture or send-flow"),
  title: z.string().trim().min(1).max(120),
  /** One or two lines: what the diagram shows and when to read it. */
  about: z.string().trim().max(500).nullable().optional(),
  /** Mermaid source: flowchart, sequenceDiagram, erDiagram, stateDiagram… */
  source: z.string().trim().min(1).max(100_000),
});
export type SystemDiagramInput = z.input<typeof systemDiagramInputSchema>;
export type SystemDiagramData = z.output<typeof systemDiagramInputSchema>;
