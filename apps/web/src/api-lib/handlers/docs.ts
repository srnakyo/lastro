import { docBuildsService } from "@lastro/core";
import { storeFromEnv } from "@lastro/storage";
import { buildDocs, packageReportMarkdown } from "../../server/docs";
import { body } from "../http";
import type { ApiRouter } from "../router";
import { docsBuildSchema, docsFileSchema } from "../requests";
import { tokenProject } from "../scope";


export function docsRoutes(router: ApiRouter) {
  router
    .on("POST", "/projects/:key/docs", async ({ token, params, request }) => buildDocs((await tokenProject(token, params.key ?? "")).id, token.actor, docsBuildSchema.parse(await body(request))))
    .on("GET", "/projects/:key/report/:pkg", async ({ token, params, query }) => {
      const lang = query.get("lang") === "pt-BR" ? "pt-BR" : query.get("lang") === "en" ? "en" : undefined;
      const markdown = await packageReportMarkdown((await tokenProject(token, params.key ?? "")).id, params.pkg ?? "", { lang, commit: query.get("commit") });
      return new Response(markdown, { headers: { "content-type": "text/markdown; charset=utf-8" } });
    })
    .on("GET", "/projects/:key/docs", async ({ token, params }) => docBuildsService.latest((await tokenProject(token, params.key ?? "")).id))
    .on("GET", "/projects/:key/docs/:file", async ({ token, params }) => {
      const [document, format] = (params.file ?? "").split(".");
      const file = docsFileSchema.parse({ document, format });
      const doc = await docBuildsService.read((await tokenProject(token, params.key ?? "")).id, file.document, file.format, storeFromEnv());
      return new Response(new Blob([doc.bytes as Uint8Array<ArrayBuffer>]), { headers: { "content-type": doc.contentType } });
    });
}
