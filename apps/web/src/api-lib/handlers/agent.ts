import { addTouches, agentEventsService, lockedTestFiles, setTouches } from "@lastro/core";
import { body } from "../http";
import type { ApiRouter } from "../router";
import { agentEventSchema, requirementTouchesSchema, touchesSchema } from "../requests";
import { tokenProject } from "../scope";


/** Endpoints the agent hooks call: touched files, locked tests and session events. */
export function agentRoutes(router: ApiRouter) {
  router
    .on("POST", "/projects/:key/touches", async ({ token, params, request }) => {
      const input = touchesSchema.parse(await body(request));
      return addTouches((await tokenProject(token, params.key ?? "")).id, token.actor, input.files, input.branch, input.requirement);
    })
    .on("POST", "/projects/:key/requirements/:code/touches", async ({ token, params, request }) => {
      const input = requirementTouchesSchema.parse(await body(request));
      return setTouches((await tokenProject(token, params.key ?? "")).id, token.actor, params.code ?? "", input.files);
    })
    .on("GET", "/projects/:key/locked-tests", async ({ token, params }) => lockedTestFiles((await tokenProject(token, params.key ?? "")).id))
    .on("POST", "/projects/:key/agent-events", async ({ token, params, request }) => {
      const e = agentEventSchema.parse(await body(request));
      await agentEventsService.record((await tokenProject(token, params.key ?? "")).id, { agent: e.agent, externalId: e.session }, e.kind, e.payload as never);
      return { ok: true };
    });
}
