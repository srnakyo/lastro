import { runningNow } from "@lastro/core";
import { createServerFn } from "@tanstack/react-start";
import { requireWorkspace } from "./context.server";

/** What runs in the workspace now: the projects with an agent at work or waiting, and the machines. */
export const listRunning = createServerFn({ method: "GET" }).handler(async () => runningNow((await requireWorkspace()).workspace.id));
