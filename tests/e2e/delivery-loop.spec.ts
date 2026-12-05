import { expect, test } from "@playwright/test";
import { hydrated, signIn } from "./helpers";

// DLV-E2E03 waits in its local test (scripts/demo/seed-deliveries.ts); this test sends it to a second loop.
test.skip(({ isMobile }) => isMobile, "changes data: runs once, on desktop");

test("a failed step opens the next loop from the plan (REQ-D3PV1)", async ({ page }) => {
  await signIn(page);
  await page.goto("/projects/e2e-demo/deliveries/DLV-E2E03");
  await hydrated(page);
  await page.getByRole("button", { name: "Failed" }).click();
  await page.getByLabel("What you saw").fill("The line shows 0%");
  await page.getByRole("dialog").getByRole("button", { name: "Failed" }).click();
  await expect(page.getByText("Something failed or changes were asked: moving on opens loop 2 from the plan.")).toBeVisible();
  await page.getByRole("button", { name: "Open loop 2" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Open loop 2" }).click();
  await expect(page.getByText("Each loop · Loop 2")).toBeVisible();
  await expect(page.locator("[aria-current=step]")).toContainText("Plan in waves");
  await expect(page.getByText("New loop 2: Local test → Plan in waves")).toBeVisible();
});
