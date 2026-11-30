import { systemDiagramsService } from "@lastro/core";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireProject } from "./context.server";

/** The diagrams of the system the agent drew, newest content as stored. */
export const listSystemDiagrams = createServerFn({ method: "GET" })
  .validator((d: unknown) => z.object({ key: z.string() }).parse(d))
  .handler(async ({ data }) => systemDiagramsService.list((await requireProject(data.key)).project.id));
