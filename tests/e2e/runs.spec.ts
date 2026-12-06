import { expect, test } from "@playwright/test";
import { open, signIn } from "./helpers";

test.skip(({ isMobile }) => isMobile, "runs once, on desktop");

test("a run says which tests passed again since the previous run, and links to it (REQ-S9A2B)", async ({ page }) => {
  await signIn(page);
  await open(page, "/projects/shop-demo/runs");
  await page.getByRole("link", { name: "b2c3d4e" }).click();
  await page.waitForLoadState("networkidle");
  const changes = page.getByRole("region", { name: "Since the previous run" });
  await expect(changes.getByRole("link", { name: "compared with run a1b2c3d" }).first()).toBeVisible();
  await expect(changes.getByText("Passing again").first()).toBeVisible();
  await expect(changes.getByText(/drops items after 7 days/)).toBeVisible();
});

test("a failing stage's output stays in its column, and a run says when it is compared with an earlier run of its commit (REQ-S9A2B)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page);
  await open(page, "/projects/shop-demo/runs");
  await page.getByRole("link", { name: "a1b2c3d" }).click();
  await page.waitForLoadState("networkidle");
  const changes = await page.getByRole("region", { name: "Since the previous run" }).boundingBox();
  const output = await page.locator("pre").first().boundingBox();
  const command = await page.getByText(/^\$ bun test 'tests\/cart\.test\.ts'/).first().boundingBox();
  expect(output && changes && output.x + output.width).toBeLessThanOrEqual(changes?.x ?? 0);
  expect(command && changes && command.x + command.width).toBeLessThanOrEqual(changes?.x ?? 0);

  await open(page, "/projects/shop-demo/runs");
  await page.getByRole("link", { name: "c3d4e5f" }).first().click();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("region", { name: "Since the previous run" }).getByRole("link", { name: "compared with the previous run of this commit" })).toBeVisible();
});
