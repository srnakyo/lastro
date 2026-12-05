import { LASTRO_VERSION, VERSION_HEADER } from "@lastro/shared";
import { z } from "zod";
import { ROUTE_DOCS, TAGS, type RouteDoc } from "./route-docs";

interface Route {
  method: string;
  path: string;
}

const ERROR = { $ref: "#/components/schemas/Error" };

/** "/projects/:key/requirements/:code" as OpenAPI writes it, and the names of its parameters. */
const openPath = (path: string) => path.replace(/:([a-zA-Z]+)/g, "{$1}");
const pathParams = (path: string) => [...path.matchAll(/:([a-zA-Z]+)/g)].map((m) => m[1] as string);

/** postProjectsKeyDeliveriesCodeNext: unique per route, stable while the route is. */
const operationId = (r: Route) => r.method.toLowerCase() + r.path.split(/[^a-zA-Z0-9]+/).filter(Boolean).map((w) => w[0]?.toUpperCase() + w.slice(1)).join("");

function jsonSchema(schema: z.ZodType) {
  const { $schema: _dialect, ...rest } = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as Record<string, unknown>;
  return rest;
}

function requestBody(doc: RouteDoc) {
  if (doc.body) return { required: true, content: { "application/json": { schema: jsonSchema(doc.body) } } };
  if (doc.upload === "multipart") return { required: true, content: { "multipart/form-data": { schema: { type: "object", properties: { file: { type: "string", format: "binary" } }, additionalProperties: true } } } };
  if (doc.upload === "json-any") return { required: true, content: { "application/json": { schema: { type: "object" } } } };
  return undefined;
}

function operation(route: Route, doc: RouteDoc, open: boolean) {
  const parameters = [
    ...pathParams(route.path).map((name) => ({ name, in: "path", required: true, schema: { type: "string" } })),
    ...Object.entries(doc.query ?? {}).map(([name, description]) => ({ name, in: "query", required: false, description, schema: { type: "string" } })),
  ];
  const body = requestBody(doc);
  return {
    operationId: operationId(route),
    tags: [doc.tag],
    summary: doc.summary,
    ...(open ? { security: [] } : {}),
    ...(parameters.length ? { parameters } : {}),
    ...(body ? { requestBody: body } : {}),
    responses: {
      "200": { description: "Done", headers: { [VERSION_HEADER]: { $ref: "#/components/headers/Version" } }, content: { [doc.produces ?? "application/json"]: { schema: {} } } },
      "4XX": { description: "Refused: 401/403 a missing or wrong token, 404 not found, 409 not allowed now, 422 an invalid body", content: { "application/json": { schema: ERROR } } },
      "5XX": { description: "The server failed, with no internals", content: { "application/json": { schema: ERROR } } },
    },
  };
}

/** The OpenAPI 3.1 document of /api/v1, built from the routes and their zod schemas: it cannot drift from them. */
export function openApiDocument(routes: Route[], open: Route[]) {
  const paths: Record<string, Record<string, unknown>> = {};
  const add = (route: Route, isOpen: boolean) => {
    const doc = ROUTE_DOCS[`${route.method} ${route.path}`];
    if (!doc) throw new Error(`no OpenAPI entry for ${route.method} ${route.path} in route-docs.ts`);
    (paths[openPath(route.path)] ??= {})[route.method.toLowerCase()] = operation(route, doc, isOpen);
  };
  for (const route of routes) add(route, false);
  for (const route of open) add(route, true);
  return {
    openapi: "3.1.1",
    info: {
      title: "Lastro API",
      version: LASTRO_VERSION,
      summary: "Requirements, evidence and quality gates for AI-driven development",
      description: "The REST API the lastro CLI and agents use. Every call carries a token (Authorization: Bearer lst_...): an agent's, from `lastro login` or Workspace settings › Access tokens, or a person's. Every answer says the server's version in x-lastro-version. The MCP endpoint is /api/mcp.",
      license: { name: "MIT", identifier: "MIT" },
    },
    servers: [{ url: "{server}/api/v1", variables: { server: { default: "http://localhost:4317", description: "Your Lastro server" } } }],
    security: [{ token: [] }],
    tags: TAGS,
    paths,
    components: {
      securitySchemes: { token: { type: "http", scheme: "bearer", description: "A Lastro token: lst_..." } },
      headers: { Version: { description: "The server's Lastro version", schema: { type: "string" } } },
      schemas: {
        Error: { type: "object", required: ["error", "code"], properties: { error: { type: "string", description: "What went wrong, for a person or an agent to read" }, code: { type: "string", description: "VALIDATION, NOT_FOUND, FORBIDDEN, CONFLICT, INTERNAL..." }, details: { description: "The invalid fields, when the body was invalid" } } },
      },
    },
  };
}
