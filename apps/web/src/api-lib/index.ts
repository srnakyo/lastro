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

/** Entry for /api/v1/*: token, route, JSON. */
export async function handleApi(request: Request): Promise<Response> {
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
