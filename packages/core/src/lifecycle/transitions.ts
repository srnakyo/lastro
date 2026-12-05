import type { ActorType, RequirementStatus } from "@lastro/shared";

/** The agent or a person: they do the same work. */
const ANYONE: ActorType[] = ["user", "agent"];

/** Who may move a requirement along each edge: anyone, or only Lastro itself (from the evidence). */
const EDGES: Record<string, ActorType[]> = {
  "captured>specified": ["system"],
  "specified>captured": ["system"],
  "specified>approved": [...ANYONE, "system"],
  "approved>specified": ["system"],
  "approved>building": ANYONE,
  "building>specified": ["system"],
  "building>verified": ["system"],
  "verified>building": ["system"],
  "verified>previewed": ANYONE,
  "verified>delivered": ["system"],
  "previewed>delivered": ["system"],
  "delivered>accepted": ANYONE,
  // A change of what was delivered opens a revision: the work starts again on it.
  "delivered>building": ["system"],
  "accepted>building": ["system"],
  "delivered>reopened": ["system"],
  "accepted>reopened": ["system"],
  "verified>reopened": ["system"],
  "reopened>building": [...ANYONE, "system"],
  "captured>dropped": ANYONE,
  "specified>dropped": ANYONE,
  "approved>dropped": ANYONE,
};

export const LIFECYCLE_EDGES = Object.keys(EDGES).map((k) => k.split(">") as [RequirementStatus, RequirementStatus]);

export function allowedActors(from: RequirementStatus, to: RequirementStatus): ActorType[] {
  return EDGES[`${from}>${to}`] ?? [];
}

/** The statuses still to be done: not verified yet. */
export const PENDING_STATUSES: readonly RequirementStatus[] = ["captured", "specified", "approved", "building", "reopened"];

/** Pending means not verified yet: only what is still to be done counts. */
export function isPending(status: RequirementStatus): boolean {
  return PENDING_STATUSES.includes(status);
}
