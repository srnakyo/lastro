import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { LASTRO_VERSION } from "@lastro/shared";
import { apiRouter, handleApi, publicRouter } from "../../apps/web/src/api-lib";
import { ROUTE_DOCS, TAGS } from "../../apps/web/src/api-lib/openapi/route-docs";
import { OPENAPI_FILE, openApiText } from "../../scripts/openapi";

describe("the API describes itself in OpenAPI (REQ-APD0C)", () => {
  it("documents every route, and only those, each in a known group", () => {
    const routes = [...apiRouter.list(), ...publicRouter.list()].map((r) => `${r.method} ${r.path}`).sort();
    expect(Object.keys(ROUTE_DOCS).sort()).toEqual(routes);
    const groups = TAGS.map((t) => t.name);
    for (const doc of Object.values(ROUTE_DOCS)) expect(groups).toContain(doc.tag);
    const documented = [...new Set(Object.keys(ROUTE_DOCS).map((r) => r.split(" ")[0] ?? ""))].sort();
    expect([...new Set([...apiRouter.methods(), ...publicRouter.methods()])].sort()).toEqual(documented);
  });

  it("serves the document without a token, with the bodies the routes read", async () => {
    const answer = await handleApi(new Request("http://lastro.test/api/v1/openapi.json"));
    expect(answer.status).toBe(200);
    const doc = (await answer.json()) as { openapi: string; info: { version: string }; paths: Record<string, Record<string, { requestBody?: { content: Record<string, { schema: { properties?: Record<string, unknown> } }> }; security?: unknown[] }>> };
    expect(doc.openapi).toBe("3.1.1");
    expect(doc.info.version).toBe(LASTRO_VERSION);
    const link = doc.paths["/projects/{key}/requirements/{code}/tests"]?.post;
    expect(Object.keys(link?.requestBody?.content["application/json"]?.schema.properties ?? {})).toEqual(["criterion", "test"]);
    expect(doc.paths["/cli/login"]?.post?.security).toEqual([]);
    expect(doc.paths["/projects"]?.get?.security).toBeUndefined();
  });

  it("is committed as docs/api/openapi.json, the same as the server serves (bun scripts/openapi.ts)", () => {
    expect(readFileSync(OPENAPI_FILE, "utf8")).toBe(openApiText());
  });
});
