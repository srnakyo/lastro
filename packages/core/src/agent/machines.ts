import type { MachineReport } from "@lastro/shared";
import { db } from "../db";

/** A machine that sent nothing for this long is no longer shown. */
export const MACHINE_WINDOW_MS = 30 * 60_000;

/** Keeps what a machine's hook reported, under the workspace of the project it works on. */
export async function reportMachine(projectId: string, report: MachineReport, now: Date) {
  const project = await db().project.findUnique({ where: { id: projectId }, select: { workspaceId: true } });
  if (!project) return;
  const data = { cpus: report.cpus, memoryMb: report.memoryMb, freeMb: report.freeMb, load: report.load, slots: report.slots, seenAt: now };
  await db().machine.upsert({
    where: { workspaceId_name: { workspaceId: project.workspaceId, name: report.name } },
    create: { workspaceId: project.workspaceId, name: report.name, ...data },
    update: data,
  });
}

/** The machines of a workspace heard from lately, by name. */
export function recentMachines(workspaceId: string, now: Date) {
  return db().machine.findMany({ where: { workspaceId, seenAt: { gte: new Date(now.getTime() - MACHINE_WINDOW_MS) } }, orderBy: { name: "asc" } });
}
