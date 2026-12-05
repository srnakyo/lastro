import { agentEventsService, deliveriesService } from "@lastro/core";
import { database } from "@lastro/database";
import type { Actor } from "@lastro/shared";

const AGENT: Actor = { type: "agent", id: "claude-code" };

const MACHINES = {
  studio: { name: "studio", cpus: 12, memoryMb: 32_768, freeMb: 13_900, load: 2.4, slots: 4 },
  buildBox: { name: "build-box", cpus: 16, memoryMb: 65_536, freeMb: 41_200, load: 3.1, slots: 6 },
};

/** The recording writes agents and checks as they happen: it runs only on a database made for the demo. */
export async function demoDatabaseOnly() {
  const [row] = await database().$queryRawUnsafe<{ db: string }[]>("select current_database() as db");
  if (!row?.db.includes("demo")) throw new Error(`the GIFs record on a demo database (its name with "demo"), not on ${row?.db}: set LASTRO_DATABASE_URL to the demo server's database`);
}

/** The demo projects of the demo user's workspace, by key. */
export async function demoProjects() {
  const projects = await database().project.findMany({ where: { workspace: { slug: "lastro-dev" } }, select: { id: true, key: true } });
  return new Map(projects.map((p) => [p.key, p.id]));
}

const session = (externalId: string) => ({ agent: "claude-code", externalId });

/** Agents at work now: Lastro's own waiting for its person, the billing demo and the shop on two machines (the shop last). */
export async function agentsAtWork(projects: Map<string, string>) {
  const at = (key: string) => {
    const id = projects.get(key);
    if (!id) throw new Error(`no ${key} project: seed the demo first (bun scripts/seed-dev.ts)`);
    return id;
  };
  await agentEventsService.record(at("lastro"), session("gif-lastro"), "session.prompt", { machine: MACHINES.studio });
  await agentEventsService.record(at("lastro"), session("gif-lastro"), "session.stop", {});
  await agentEventsService.record(at("billing-demo"), session("gif-billing"), "session.prompt", { machine: MACHINES.studio });
  await agentEventsService.record(at("shop-demo"), session("gif-cart"), "session.prompt", { machine: MACHINES.buildBox });
  await agentEventsService.record(at("shop-demo"), session("gif-dark"), "session.prompt", { machine: MACHINES.studio });
}

/** The automated check in production reaches its last step: it passes, and the check ends. */
export async function productionStepPasses(projectId: string) {
  await deliveriesService.check(projectId, AGENT, "DLV-CRT01", { requirement: "REQ-CRT01", criterion: "AC-2", passed: true, via: "tests/cart.test.ts::drops items after 7 days" });
  await deliveriesService.production(projectId, AGENT, "DLV-CRT01", { action: "end" });
}
