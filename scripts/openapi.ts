/**
 * Writes docs/api/openapi.json, the OpenAPI document the server serves at /api/v1/openapi.json:
 * bun scripts/openapi.ts. A test fails while the committed copy differs from the routes.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { apiRouter, publicRouter } from "../apps/web/src/api-lib";
import { openApiDocument } from "../apps/web/src/api-lib/openapi/document";

export const OPENAPI_FILE = fileURLToPath(new URL("../docs/api/openapi.json", import.meta.url));
export const openApiText = () => `${JSON.stringify(openApiDocument(apiRouter.list(), publicRouter.list()), null, 2)}\n`;

if (import.meta.main) {
  writeFileSync(OPENAPI_FILE, openApiText());
  console.log(OPENAPI_FILE);
}
