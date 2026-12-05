import { deliveriesService } from "@lastro/core";
import { deliveryAnswerSchema, deliveryBackSchema, deliveryCheckAllSchema, deliveryCheckSchema, deliveryCritiqueSchema, deliveryInputSchema, deliveryItemsSchema, deliveryNextSchema, deliveryPlanSchema, deliveryProductionSchema, deliveryPullRequestSchema, deliveryVerdictSchema } from "@lastro/shared";
import { body } from "../http";
import type { ApiRouter } from "../router";
import { deliveriesOrderSchema } from "../requests";
import { tokenProject } from "../scope";

const project = async (token: Parameters<typeof tokenProject>[0], key: string | undefined) => (await tokenProject(token, key ?? "")).id;

/** Deliveries through the API: the agent's token moves them along (lastro dlv), a person's too. */
export function deliveryRoutes(router: ApiRouter) {
  router
    .on("GET", "/projects/:key/deliveries", async ({ token, params, query }) => deliveriesService.list(await project(token, params.key), { open: query.get("open") === "1" }))
    .on("POST", "/projects/:key/deliveries", async ({ token, params, request }) => deliveriesService.create(await project(token, params.key), token.actor, deliveryInputSchema.parse(await body(request))))
    .on("GET", "/projects/:key/deliveries/:code", async ({ token, params }) => deliveriesService.get(await project(token, params.key), params.code ?? ""))
    .on("POST", "/projects/:key/deliveries/:code/answer", async ({ token, params, request }) => deliveriesService.answer(await project(token, params.key), token.actor, params.code ?? "", deliveryAnswerSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/items", async ({ token, params, request }) => deliveriesService.items(await project(token, params.key), token.actor, params.code ?? "", deliveryItemsSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/plan", async ({ token, params, request }) => deliveriesService.plan(await project(token, params.key), token.actor, params.code ?? "", deliveryPlanSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/next", async ({ token, params, request }) => deliveriesService.next(await project(token, params.key), token.actor, params.code ?? "", deliveryNextSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/back", async ({ token, params, request }) => deliveriesService.back(await project(token, params.key), token.actor, params.code ?? "", deliveryBackSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/check", async ({ token, params, request }) => deliveriesService.check(await project(token, params.key), token.actor, params.code ?? "", deliveryCheckSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/check-all", async ({ token, params, request }) => deliveriesService.checkAll(await project(token, params.key), token.actor, params.code ?? "", deliveryCheckAllSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/verdict", async ({ token, params, request }) => deliveriesService.verdict(await project(token, params.key), token.actor, params.code ?? "", deliveryVerdictSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/critique", async ({ token, params, request }) => deliveriesService.critique(await project(token, params.key), token.actor, params.code ?? "", deliveryCritiqueSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/pull-request", async ({ token, params, request }) => deliveriesService.pullRequest(await project(token, params.key), token.actor, params.code ?? "", deliveryPullRequestSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries/:code/production", async ({ token, params, request }) => deliveriesService.production(await project(token, params.key), token.actor, params.code ?? "", deliveryProductionSchema.parse(await body(request))))
    .on("POST", "/projects/:key/deliveries-order", async ({ token, params, request }) => {
      const { codes } = deliveriesOrderSchema.parse(await body(request));
      await deliveriesService.reorder(await project(token, params.key), codes);
      return { ok: true };
    });
}
