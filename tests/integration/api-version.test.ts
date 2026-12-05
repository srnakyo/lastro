import { beforeEach, describe, expect, it } from "bun:test";
import { tokensService } from "@lastro/core";
import { LASTRO_VERSION, VERSION_HEADER } from "@lastro/shared";
import { handleApi } from "../../apps/web/src/api-lib";
import { resetDatabase } from "../helpers/db";
import { createProject } from "../helpers/fixtures";

beforeEach(resetDatabase);

const call = (path: string, token?: string, init: RequestInit = {}) =>
  handleApi(new Request(`http://lastro.test/api/v1${path}`, { ...init, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json" } }));

describe("the server's version on every answer (REQ-VRSN1)", () => {
  it("says it on a result, a refusal, an unknown route and a route without a token", async () => {
    const { workspace, actor } = await createProject();
    const { token } = await tokensService.create(workspace.id, actor, { name: "agent", kind: "agent" });
    const answers = [
      await call("/projects", token),
      await call("/projects"),
      await call("/no-such-route", token),
      await call("/cli/login", undefined, { method: "POST", body: JSON.stringify({ host: "pc" }) }),
    ];
    expect(answers.map((a) => a.status)).toEqual([200, 403, 404, 200]);
    for (const answer of answers) expect(answer.headers.get(VERSION_HEADER)).toBe(LASTRO_VERSION);
  });
});
