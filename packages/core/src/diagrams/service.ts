import { systemDiagramInputSchema, type Actor, type SystemDiagramInput } from "@lastro/shared";
import { auditService } from "../audit/service";
import { db, transaction } from "../db";
import { notFound } from "../errors";
import { loadScope } from "../scope/project-scope";

/**
 * Diagrams of the system being built (architecture, the main flows, the data model), drawn in Mermaid by the
 * agent that builds it and kept current as the system changes. Lastro stores them, shows them and exports them.
 */
export const systemDiagramsService = {
  list(projectId: string) {
    return db().systemDiagram.findMany({ where: { projectId }, orderBy: { slug: "asc" }, select: { slug: true, title: true, about: true, source: true, updatedAt: true } });
  },

  /** Creates the diagram, or replaces the one with the same slug. */
  async put(projectId: string, actor: Actor, raw: SystemDiagramInput) {
    const input = systemDiagramInputSchema.parse(raw);
    return transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      const data = { title: input.title, about: input.about ?? null, source: input.source };
      const saved = await tx.systemDiagram.upsert({ where: { projectId_slug: { projectId, slug: input.slug } }, create: { projectId, slug: input.slug, ...data }, update: data, select: { slug: true, title: true, updatedAt: true } });
      await auditService.record(tx, { workspaceId: scope.workspaceId, projectId, actor, action: "diagram.put", entity: "diagram", entityId: input.slug, data: { title: input.title } });
      return saved;
    });
  },

  async remove(projectId: string, actor: Actor, slug: string) {
    return transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      const removed = await tx.systemDiagram.deleteMany({ where: { projectId, slug } });
      if (removed.count === 0) throw notFound(`diagram ${slug}`);
      await auditService.record(tx, { workspaceId: scope.workspaceId, projectId, actor, action: "diagram.remove", entity: "diagram", entityId: slug });
    });
  },
};
