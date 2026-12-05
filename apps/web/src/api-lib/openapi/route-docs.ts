import { answerInputSchema, decisionInputSchema, deliveryAnswerSchema, deliveryBackSchema, deliveryCheckAllSchema, deliveryCheckSchema, deliveryCritiqueSchema, deliveryInputSchema, deliveryItemsSchema, deliveryNextSchema, deliveryPlanSchema, deliveryProductionSchema, deliveryPullRequestSchema, deliveryVerdictSchema, incidentInputSchema, projectInputSchema, questionInputSchema, requirementInputSchema, requirementUpdateSchema, systemDiagramInputSchema, triageInputSchema } from "@lastro/shared";
import type { z } from "zod";
import * as req from "../requests";

/** What the OpenAPI document says of one route: what it does, the body it reads and its query parameters. */
export interface RouteDoc {
  tag: string;
  summary: string;
  body?: z.ZodType;
  /** A body that is not JSON: a file upload, or a document the server reads as it is. */
  upload?: "multipart" | "json-any";
  query?: Record<string, string>;
  /** What answers instead of JSON. */
  produces?: string;
}

const P = "Projects", R = "Requirements", S = "Spec", W = "Workflow", V = "Runs and gate", D = "Documents", G = "Diagrams", A = "Agent", L = "Deliveries", C = "CLI login";

/** The groups of routes, in the order the document lists them. */
export const TAGS: { name: string; description: string }[] = [
  { name: P, description: "The workspace's projects, their export and what is pending" },
  { name: R, description: "Requirements: quotes, criteria, tests and their lifecycle" },
  { name: S, description: "Decisions, questions, incidents and sources" },
  { name: W, description: "Approving, accepting, unlocking, answering and confirming, by an agent or a person, kept in the audit" },
  { name: V, description: "The verify plan, the runs the CLI executes and the gate" },
  { name: D, description: "The documents built for the requester and the team" },
  { name: G, description: "Mermaid diagrams of the system" },
  { name: A, description: "What the agent hooks send: touched files, locked tests, session events" },
  { name: L, description: "Deliveries: scope, waves, build, local test, review, merge and production" },
  { name: C, description: "lastro login in the browser, before the CLI has a token" },
];

/** Every route of /api/v1, by "METHOD /path": a test fails while a route has no entry here. */
export const ROUTE_DOCS: Record<string, RouteDoc> = {
  "GET /me": { tag: P, summary: "Who the token is: its kind, its workspace and its project, if bound to one" },
  "GET /projects": { tag: P, summary: "The projects of the token's workspace" },
  "POST /projects": { tag: P, summary: "Create a project", body: projectInputSchema },
  "GET /projects/:key": { tag: P, summary: "One project with its configuration" },
  "GET /projects/:key/context": { tag: P, summary: "What an agent needs at session start: requirements at work, glossary, invariants, decisions, questions" },
  "POST /projects/:key/import": { tag: P, summary: "Apply a .lastro/ export to the project, through the same services as every change", upload: "json-any", query: { dryRun: "1 to see the plan without applying it" } },
  "GET /projects/:key/export": { tag: P, summary: "The project as the .lastro/ export" },
  "GET /projects/:key/pending": { tag: P, summary: "What is not verified yet, grouped by what holds it", query: { package: "Only this package" } },
  "GET /projects/:key/requirements": { tag: R, summary: "The requirements, with what holds each one back", query: { status: "Only this status", type: "Only this type", package: "Only this package" } },
  "GET /projects/:key/requirements/:code": { tag: R, summary: "One requirement: quotes, fields, criteria and tests, decisions, questions, blockers" },
  "POST /projects/:key/requirements": { tag: R, summary: "Propose a requirement with its literal quote", body: requirementInputSchema },
  "PATCH /projects/:key/requirements/:code": { tag: R, summary: "Change a requirement; after approval it is a revision with its reason", body: requirementUpdateSchema },
  "POST /projects/:key/requirements/:code/start": { tag: R, summary: "Start building a requirement", body: req.startSchema },
  "POST /projects/:key/requirements/:code/approve": { tag: R, summary: "Approve a requirement's spec" },
  "POST /projects/:key/requirements/:code/tests": { tag: R, summary: "Link a test to a criterion", body: req.testLinkSchema },
  "POST /projects/:key/requirements/:code/tests/unlink": { tag: R, summary: "Take a test off a criterion that keeps another", body: req.testLinkSchema },
  "POST /projects/:key/requirements/:code/criteria/:criterion/preexisting": { tag: R, summary: "Say a criterion's tests check a behavior that already existed", body: req.reasonSchema },
  "POST /projects/:key/requirements/:code/criteria/:criterion/elsewhere": { tag: R, summary: "Note how a criterion is checked outside dev", body: req.elsewhereSchema },
  "POST /projects/:key/requirements/:code/touches": { tag: R, summary: "Replace the files a requirement touches", body: req.requirementTouchesSchema },
  "POST /projects/:key/requirements/:code/sign": { tag: V, summary: "Sign a manual stage of a requirement", upload: "json-any" },
  "POST /projects/:key/requirements/:code/accept": { tag: W, summary: "Record the requester's acceptance", body: req.referenceSchema },
  "POST /projects/:key/requirements/:code/drop": { tag: W, summary: "Drop a requirement from scope", body: req.reasonSchema },
  "POST /projects/:key/requirements/:code/unlock": { tag: W, summary: "Open a revision of a delivered requirement, whose criteria and tests were locked", body: req.unlockSchema },
  "POST /projects/:key/decisions": { tag: S, summary: "Record a decision or an assumption", body: decisionInputSchema },
  "POST /projects/:key/decisions/:code/confirm": { tag: W, summary: "Confirm a decision", body: req.confirmSchema },
  "POST /projects/:key/decisions/:code/merge": { tag: W, summary: "Merge a decision into another", body: req.mergeSchema },
  "POST /projects/:key/decisions/:code/overturn": { tag: W, summary: "Overturn a decision, naming the one that replaces it", body: req.overturnSchema },
  "POST /projects/:key/questions": { tag: S, summary: "Ask the developer or the requester", body: questionInputSchema },
  "POST /projects/:key/questions/:code/answer": { tag: W, summary: "Record an answer and release what it blocked", body: answerInputSchema },
  "POST /projects/:key/incidents": { tag: S, summary: "Record a complaint after delivery", body: incidentInputSchema },
  "POST /projects/:key/incidents/:code/triage": { tag: W, summary: "Triage an incident: its cause and its billing", body: triageInputSchema },
  "POST /projects/:key/sources": { tag: S, summary: "Bring a source in (brief, document, chat, audio, video)", upload: "multipart" },
  "POST /projects/:key/sources/:code/final": { tag: W, summary: "Mark a source's version as final" },
  "GET /projects/:key/verify-plan": { tag: V, summary: "What a verify runs: the configuration, the requirements and their tests", query: { codes: "Requirement codes, comma separated", code: "One requirement code" } },
  "POST /projects/:key/runs": { tag: V, summary: "Record a run the CLI executed: stages, tests, coverage, findings", upload: "json-any" },
  "GET /projects/:key/runs": { tag: V, summary: "The runs, newest first" },
  "GET /projects/:key/runs/:id": { tag: V, summary: "One run with its stages and failing tests" },
  "POST /projects/:key/gate": { tag: V, summary: "The gate of each requirement for the working tree the CLI sends", body: req.gateSchema },
  "GET /projects/:key/tests": { tag: V, summary: "Every test the runs saw, with the criteria it covers" },
  "POST /projects/:key/docs": { tag: D, summary: "Build the project's documents", body: req.docsBuildSchema },
  "GET /projects/:key/docs": { tag: D, summary: "The documents built and their files" },
  "GET /projects/:key/docs/:file": { tag: D, summary: "One document file, like CLIENT-REPORT.pdf", produces: "application/octet-stream" },
  "GET /projects/:key/report/:pkg": { tag: D, summary: "A package's report in Markdown", query: { lang: "en or pt-BR", commit: "The commit it reports on" }, produces: "text/markdown" },
  "GET /projects/:key/diagrams": { tag: G, summary: "The system diagrams" },
  "PUT /projects/:key/diagrams/:slug": { tag: G, summary: "Draw or replace a system diagram in Mermaid", body: systemDiagramInputSchema },
  "DELETE /projects/:key/diagrams/:slug": { tag: G, summary: "Remove a system diagram" },
  "POST /projects/:key/touches": { tag: A, summary: "Add the files an agent touched to a requirement", body: req.touchesSchema },
  "GET /projects/:key/locked-tests": { tag: A, summary: "The test files with sealed tests, for the edit guard" },
  "POST /projects/:key/agent-events": { tag: A, summary: "Record what an agent did: a session, a prompt, a tool call", body: req.agentEventSchema },
  "GET /projects/:key/deliveries": { tag: L, summary: "The deliveries, open ones first", query: { open: "1 for the open ones only" } },
  "POST /projects/:key/deliveries": { tag: L, summary: "Start a delivery", body: deliveryInputSchema },
  "GET /projects/:key/deliveries/:code": { tag: L, summary: "One delivery: stages, waves, script, critics, merge and production" },
  "POST /projects/:key/deliveries/:code/answer": { tag: L, summary: "Answer a scope question", body: deliveryAnswerSchema },
  "POST /projects/:key/deliveries/:code/items": { tag: L, summary: "Add requirements to the delivery or take them out", body: deliveryItemsSchema },
  "POST /projects/:key/deliveries/:code/plan": { tag: L, summary: "Plan the loop in waves", body: deliveryPlanSchema },
  "POST /projects/:key/deliveries/:code/next": { tag: L, summary: "Move the delivery on when its stage is done", body: deliveryNextSchema },
  "POST /projects/:key/deliveries/:code/back": { tag: L, summary: "Go back to an earlier stage, with the reason", body: deliveryBackSchema },
  "POST /projects/:key/deliveries/:code/check": { tag: L, summary: "Record one step of the test script", body: deliveryCheckSchema },
  "POST /projects/:key/deliveries/:code/check-all": { tag: L, summary: "Record every automated step of the script from a run", body: deliveryCheckAllSchema },
  "POST /projects/:key/deliveries/:code/verdict": { tag: L, summary: "The review's verdict on the loop", body: deliveryVerdictSchema },
  "POST /projects/:key/deliveries/:code/critique": { tag: L, summary: "What a critic says of a stage", body: deliveryCritiqueSchema },
  "POST /projects/:key/deliveries/:code/pull-request": { tag: L, summary: "The loop's pull request: head, base, CI and the OK to merge", body: deliveryPullRequestSchema },
  "POST /projects/:key/deliveries/:code/production": { tag: L, summary: "Start or end the automated check in production", body: deliveryProductionSchema },
  "POST /projects/:key/deliveries-order": { tag: L, summary: "Reorder the open deliveries", body: req.deliveriesOrderSchema },
  "POST /cli/login": { tag: C, summary: "Start a browser login for the CLI (no token)", body: req.loginStartSchema },
  "POST /cli/login/:id": { tag: C, summary: "Collect the CLI's token once the person authorized it (no token)", body: req.loginCollectSchema },
  "GET /openapi.json": { tag: P, summary: "This document (no token)" },
};
