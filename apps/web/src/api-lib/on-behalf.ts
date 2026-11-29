import { auditService, projectsService, type VerifiedToken } from "@lastro/core";
import { database } from "@lastro/database";

/** The person's words the agent sent with --said, if any. */
export function saidOf(request: Request): string | null {
  const raw = request.headers.get("x-lastro-said");
  if (!raw) return null;
  try {
    return decodeURIComponent(raw).trim().slice(0, 2000) || null;
  } catch {
    return null;
  }
}

/**
 * An agent asked by the person for one of their actions acts as that person: the action is theirs (they asked),
 * and the audit keeps that the agent did it and the words it was given. A person's token needs none of this.
 */
export function onBehalf(token: VerifiedToken, said: string | null): VerifiedToken {
  if (!said || token.kind !== "agent") return token;
  return { ...token, kind: "person", actor: { type: "user", id: token.personId } };
}

export async function auditOnBehalf(agent: VerifiedToken, said: string, request: Request, params: Record<string, string>) {
  const project = params.key ? await projectsService.getByKey(agent.workspaceId, params.key).catch(() => null) : null;
  const path = new URL(request.url).pathname.replace(/^\/api\/v1/, "");
  await database().$transaction((tx) =>
    auditService.record(tx, { workspaceId: agent.workspaceId, projectId: project?.id ?? null, actor: agent.actor, action: "person.asked_agent", entity: "request", entityId: `${request.method} ${path}`, data: { said } }),
  );
}
