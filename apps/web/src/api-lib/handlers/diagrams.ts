import { systemDiagramsService } from "@lastro/core";
import { systemDiagramInputSchema } from "@lastro/shared";
import { body } from "../http";
import { assertMermaid } from "../mermaid-check";
import type { ApiRouter } from "../router";
import { tokenProject } from "../scope";

/** The system diagrams the agent draws: list, create or replace by slug, remove. */
export function diagramRoutes(router: ApiRouter) {
  router
    .on("GET", "/projects/:key/diagrams", async ({ token, params }) => systemDiagramsService.list((await tokenProject(token, params.key ?? "")).id))
    .on("PUT", "/projects/:key/diagrams/:slug", async ({ token, params, request }) => {
      const input = systemDiagramInputSchema.omit({ slug: true }).parse(await body(request));
      await assertMermaid(input.source);
      return systemDiagramsService.put((await tokenProject(token, params.key ?? "")).id, token.actor, { ...input, slug: params.slug ?? "" });
    })
    .on("DELETE", "/projects/:key/diagrams/:slug", async ({ token, params }) => {
      await systemDiagramsService.remove((await tokenProject(token, params.key ?? "")).id, token.actor, params.slug ?? "");
      return { ok: true };
    });
}
