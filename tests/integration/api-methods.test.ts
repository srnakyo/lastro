import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { apiRouter } from "../../apps/web/src/api-lib";

/** The methods the web route at /api/v1/$ hands to the API, read from its source. */
const forwarded = () => [...readFileSync(new URL("../../apps/web/src/routes/api/v1/$.ts", import.meta.url), "utf8").matchAll(/^\s+([A-Z]+): \(\{ request \}\) => handleApi\(request\)/gm)].map((m) => m[1]);

describe("the web route that forwards /api/v1", () => {
  it("accepts every HTTP method the API answers, so no call falls through to a page", () => {
    expect(forwarded().length).toBeGreaterThan(0);
    for (const method of apiRouter.methods()) expect(forwarded()).toContain(method);
  });
});
