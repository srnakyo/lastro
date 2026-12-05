import { LASTRO_VERSION, VERSION_HEADER } from "@lastro/shared";
import { authenticate, errorResponse, json } from "./http";
import { projectRoutes } from "./handlers/projects";
import { agentRoutes } from "./handlers/agent";
import { deliveryRoutes } from "./handlers/deliveries";
import { diagramRoutes } from "./handlers/diagrams";
import { docsRoutes } from "./handlers/docs";
import { workflowRoutes } from "./handlers/workflow";
import { cliLoginRoutes } from "./handlers/cli-login";
import { runRoutes } from "./handlers/runs";
import { intakeRoutes, specRoutes } from "./handlers/spec";
import { openApiDocument } from "./openapi/document";
import { ApiRouter, type PublicContext } from "./router";

export const apiRouter = new ApiRouter();
projectRoutes(apiRouter);
specRoutes(apiRouter);
intakeRoutes(apiRouter);
runRoutes(apiRouter);
docsRoutes(apiRouter);
diagramRoutes(apiRouter);
agentRoutes(apiRouter);
workflowRoutes(apiRouter);
deliveryRoutes(apiRouter);

/** The only routes without a token: a CLI asking to be authorized, then collecting its token. */
export const publicRouter = new ApiRouter<PublicContext>();
cliLoginRoutes(publicRouter);
// The API describes itself, for anyone and any agent: no token.
publicRouter.on("GET", "/openapi.json", async () => openApiDocument(apiRouter.list(), publicRouter.list()));

/** Every answer says which Lastro gave it: the CLI warns when it and the server are not of the same series. */
function withVersion(response: Response): Response {
  try {
    response.headers.set(VERSION_HEADER, LASTRO_VERSION);
    return response;
  } catch {
    // A response whose headers are fixed (a fetched file passed through) is copied with the header.
    const copy = new Response(response.body, response);
    copy.headers.set(VERSION_HEADER, LASTRO_VERSION);
    return copy;
  }
}

/** Entry for /api/v1/*: token, route, JSON, each answer with the server's version. */
export async function handleApi(request: Request): Promise<Response> {
  return withVersion(await route(request));
}

async function route(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/v1/, "") || "/";
    const open = publicRouter.match(request.method, path);
    if (open) return json(await open.handler({ params: open.params, query: url.searchParams, request }));
    const route = apiRouter.match(request.method, path);
    if (!route) return json({ error: `no route for ${request.method} ${path}`, code: "NOT_FOUND" }, 404);
    const token = await authenticate(request);
    const result = await route.handler({ token, params: route.params, query: url.searchParams, request });
    return result instanceof Response ? result : json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
