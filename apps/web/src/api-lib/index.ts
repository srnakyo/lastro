import { authenticate, errorResponse, json } from "./http";
import { projectRoutes } from "./handlers/projects";
import { agentRoutes } from "./handlers/agent";
import { docsRoutes } from "./handlers/docs";
import { humanRoutes } from "./handlers/human";
import { cliLoginRoutes } from "./handlers/cli-login";
import { runRoutes } from "./handlers/runs";
import { intakeRoutes, specRoutes } from "./handlers/spec";
import { auditOnBehalf, onBehalf, saidOf } from "./on-behalf";
import { ApiRouter, type PublicContext } from "./router";

export const apiRouter = new ApiRouter();
projectRoutes(apiRouter);
specRoutes(apiRouter);
intakeRoutes(apiRouter);
runRoutes(apiRouter);
docsRoutes(apiRouter);
agentRoutes(apiRouter);
humanRoutes(apiRouter);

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
    // The person asked the agent for this in the chat (--said): it runs as theirs and the audit keeps the words.
    const said = saidOf(request);
    const result = await route.handler({ token: onBehalf(token, said), params: route.params, query: url.searchParams, request });
    if (said && token.kind === "agent" && request.method !== "GET") await auditOnBehalf(token, said, request, route.params);
    return result instanceof Response ? result : json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
