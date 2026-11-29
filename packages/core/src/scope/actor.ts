import type { Actor } from "@lastro/shared";
import { LastroError } from "../errors";

/**
 * Account security: creating and revoking tokens, managing members, authorizing a CLI login. These hand out
 * access, so an agent token cannot do them; a person does, signed in or with their own token. The work itself
 * (approving, unlocking, answering, confirming) has no such rule: an agent and a person do the same.
 */
export function requirePerson(actor: Actor, action: string): void {
  if (actor.type !== "user") throw new LastroError("FORBIDDEN", `${action} hands out access: a person does it, signed in to the dashboard; an agent token cannot`);
}

export const systemActor: Actor = { type: "system", id: null };
